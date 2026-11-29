import {
  FORM_SCHEMA,
  SeasonWheelCardEditor,
  configToFormData,
  formDataToConfig,
  hexToRgb,
  rgbToHex,
} from '../../src/editor';
import type { SeasonWheelCardConfig } from '../../src/types';
import { HomeAssistantMock } from '../helpers';

const ENTITY = 'sensor.four_seasons_astronomical_current_season';

/** Options only YAML can set; the editor must hand them back untouched. */
const YAML_ONLY = {
  progress: { entity: 'sensor.progress', attribute: 'percent' },
  seasons: { spring: { next_start: { entity: 'sensor.spring' } } },
  icons: { winter: 'mdi:snowman' },
  card_mod: { style: 'ha-card { background: none; }' },
};

/** Default colours as ha-form's color_rgb selector holds them. */
const DEFAULT_RGB = {
  color_spring: [76, 209, 55],
  color_summer: [251, 197, 49],
  color_autumn: [255, 159, 67],
  color_winter: [84, 160, 255],
};

const DEFAULT_DATA = {
  entity: ENTITY,
  show_progress: true,
  show_percent: true,
  show_sentence: true,
  ...DEFAULT_RGB,
};

function baseConfig(overrides: Record<string, unknown> = {}): SeasonWheelCardConfig {
  return { type: 'custom:season-wheel-card', entity: ENTITY, ...overrides };
}

/** The properties the editor sets on ha-form, which is an unknown element in jsdom. */
interface HaForm extends HTMLElement {
  hass?: unknown;
  data: Record<string, unknown>;
  schema: unknown;
  computeLabel: (field: { name: string }) => string;
  computeHelper: (field: { name: string }) => string | undefined;
}

interface Rendered {
  editor: SeasonWheelCardEditor;
  form: HaForm;
  /** The config of every config-changed event, in order. */
  changes: SeasonWheelCardConfig[];
  /** Fires value-changed like ha-form does, with the whole flat data object. */
  change: (data: Record<string, unknown>) => Promise<void>;
}

async function renderEditor(
  config: SeasonWheelCardConfig = baseConfig(),
  language: string | null = 'en'
): Promise<Rendered> {
  const editor = document.createElement('season-wheel-card-editor');
  editor.setConfig(config);
  if (language !== null) {
    editor.hass = new HomeAssistantMock(language).hass;
  }
  const changes: SeasonWheelCardConfig[] = [];
  editor.addEventListener('config-changed', (ev) => {
    const event = ev as CustomEvent<{ config: SeasonWheelCardConfig }>;
    expect(event.bubbles).toBe(true);
    expect(event.composed).toBe(true);
    changes.push(event.detail.config);
  });
  document.body.appendChild(editor);
  await editor.updateComplete;
  const form = editor.shadowRoot?.querySelector('ha-form') as HaForm;
  const change = async (data: Record<string, unknown>): Promise<void> => {
    const current = editor.shadowRoot?.querySelector('ha-form') as HaForm;
    current.dispatchEvent(new CustomEvent('value-changed', { detail: { value: data } }));
    await editor.updateComplete;
  };
  return { editor, form, changes, change };
}

describe('editor rendering', () => {
  test('renders nothing before setConfig', async () => {
    const editor = document.createElement('season-wheel-card-editor');
    document.body.appendChild(editor);
    await editor.updateComplete;
    expect(editor.shadowRoot?.querySelector('ha-form')).toBeNull();
  });

  test('one ha-form with hass and the schema of entity, three switches and four colours', async () => {
    const { editor, form } = await renderEditor();
    expect(editor.shadowRoot?.querySelectorAll('ha-form')).toHaveLength(1);
    expect(form.hass).toBe(editor.hass);
    expect(form.schema).toEqual([
      { name: 'entity', required: true, selector: { entity: { domain: 'sensor' } } },
      { name: 'show_progress', selector: { boolean: {} } },
      { name: 'show_percent', selector: { boolean: {} } },
      { name: 'show_sentence', selector: { boolean: {} } },
      { name: 'color_spring', selector: { color_rgb: {} } },
      { name: 'color_summer', selector: { color_rgb: {} } },
      { name: 'color_autumn', selector: { color_rgb: {} } },
      { name: 'color_winter', selector: { color_rgb: {} } },
    ]);
    expect(form.schema).toBe(FORM_SCHEMA);
  });

  test('data holds the defaults when the config sets nothing', async () => {
    const { form } = await renderEditor();
    expect(form.data).toEqual(DEFAULT_DATA);
  });

  test('data reflects switched-off options and hex colours; a non-hex colour has no value', async () => {
    const { form } = await renderEditor(
      baseConfig({
        show_percent: false,
        show_sentence: true,
        colors: { spring: '#00FF00', summer: 'gold' },
      })
    );
    expect(form.data).toEqual({
      ...DEFAULT_DATA,
      show_percent: false,
      color_spring: [0, 255, 0],
      color_summer: undefined,
    });
    expect(form.data).not.toHaveProperty('color_summer');
  });

  test.each([
    [
      'en',
      [
        'Season entity',
        'Show progress as fill',
        'Show percentage',
        'Show sentence below the wheel',
        'Spring colour',
        'Summer colour',
        'Autumn colour',
        'Winter colour',
      ],
      'Sensor whose state is spring, summer, autumn or winter (SolsticeHub: Current season)',
      'Custom sources for progress and dates (progress, seasons) and the icons (icons) can only be set in YAML.',
    ],
    [
      'de',
      [
        'Jahreszeit-Entität',
        'Fortschritt als Füllung anzeigen',
        'Prozentzahl anzeigen',
        'Satz unter dem Kreis anzeigen',
        'Farbe Frühling',
        'Farbe Sommer',
        'Farbe Herbst',
        'Farbe Winter',
      ],
      'Sensor mit dem Zustand spring, summer, autumn oder winter (SolsticeHub: Aktuelle Jahreszeit)',
      'Eigene Quellen für Fortschritt und Termine (progress, seasons) und die Symbole (icons) lassen sich nur im YAML einstellen.',
    ],
    [
      'nl',
      [
        'Seizoensentiteit',
        'Voortgang als vulling tonen',
        'Percentage tonen',
        'Zin onder het wiel tonen',
        'Kleur lente',
        'Kleur zomer',
        'Kleur herfst',
        'Kleur winter',
      ],
      'Sensor met de toestand spring, summer, autumn of winter (SolsticeHub: Huidig seizoen)',
      'Eigen bronnen voor voortgang en data (progress, seasons) en de pictogrammen (icons) kunnen alleen in YAML worden ingesteld.',
    ],
  ])('labels, helpers and the YAML note in %s', async (language, labels, helper, note) => {
    const { editor, form } = await renderEditor(baseConfig(), language);
    expect(FORM_SCHEMA.map((field) => form.computeLabel(field))).toEqual(labels);
    expect(form.computeHelper({ name: 'entity' })).toBe(helper);
    expect(FORM_SCHEMA.slice(1).map((field) => form.computeHelper(field))).toEqual(
      Array(7).fill(undefined)
    );
    const noteElement = editor.shadowRoot?.querySelector('ha-form + p.note');
    expect(noteElement?.textContent).toBe(note);
  });

  test('an unknown schema name is its own label', async () => {
    const { form } = await renderEditor();
    expect(form.computeLabel({ name: 'something_else' })).toBe('something_else');
  });

  test('without hass the labels are english', async () => {
    const { form } = await renderEditor(baseConfig(), null);
    expect(form.computeLabel({ name: 'entity' })).toBe('Season entity');
  });
});

describe('editor changes', () => {
  test('switching off writes false, switching back on removes the key', async () => {
    const { changes, change } = await renderEditor();
    await change({ ...DEFAULT_DATA, show_percent: false });
    expect(changes[0]).toEqual(baseConfig({ show_percent: false }));
    await change({ ...DEFAULT_DATA, show_percent: true });
    expect(changes[1]).toEqual(baseConfig());
    expect(changes[1]).not.toHaveProperty('show_percent');
  });

  test.each(['show_progress', 'show_sentence'])('switching %s off writes false', async (key) => {
    const { changes, change } = await renderEditor();
    await change({ ...DEFAULT_DATA, [key]: false });
    expect(changes).toEqual([baseConfig({ [key]: false })]);
  });

  test('picking an entity writes it; a missing entity becomes an empty string', async () => {
    const { changes, change } = await renderEditor();
    await change({ ...DEFAULT_DATA, entity: 'sensor.other' });
    expect(changes[0]).toEqual(baseConfig({ entity: 'sensor.other' }));
    const withoutEntity: Record<string, unknown> = { ...DEFAULT_DATA };
    delete withoutEntity.entity;
    await change(withoutEntity);
    expect(changes[1]).toEqual(baseConfig({ entity: '' }));
  });

  test('a new colour is written as lowercase hex', async () => {
    const { changes, change } = await renderEditor();
    await change({ ...DEFAULT_DATA, color_winter: [116, 185, 255] });
    expect(changes).toEqual([baseConfig({ colors: { winter: '#74b9ff' } })]);
  });

  test('a colour reset to its default removes the key and the empty colors object', async () => {
    const { changes, change, form } = await renderEditor(
      baseConfig({ colors: { winter: '#74b9ff' } })
    );
    expect(form.data.color_winter).toEqual([116, 185, 255]);
    await change({ ...DEFAULT_DATA });
    expect(changes).toEqual([baseConfig()]);
    expect(changes[0]).not.toHaveProperty('colors');
  });

  test('a non-hex colour from YAML stays until a new colour is picked', async () => {
    const config = baseConfig({ colors: { summer: 'gold', autumn: '#123456' } });
    const { changes, change, form } = await renderEditor(config);
    await change({ ...form.data, show_sentence: false });
    expect(changes[0]).toEqual({ ...config, show_sentence: false });
    await change({ ...form.data, color_summer: [1, 2, 3] });
    expect(changes[1]?.colors).toEqual({ summer: '#010203', autumn: '#123456' });
  });

  test('YAML-only keys and type are preserved, the result is a new object', async () => {
    const config = baseConfig({ ...YAML_ONLY, show_progress: false });
    const { changes, change, form } = await renderEditor(config);
    await change({ ...form.data, color_spring: [0, 0, 0] });
    expect(changes[0]).toEqual({ ...config, colors: { spring: '#000000' } });
    expect(changes[0]).not.toBe(config);
    expect(changes[0]?.card_mod).toBe(YAML_ONLY.card_mod);
    expect(config).not.toHaveProperty('colors');
  });

  test('the next form data follows the changed config', async () => {
    const { change, editor } = await renderEditor();
    await change({ ...DEFAULT_DATA, show_progress: false, color_autumn: [1, 1, 1] });
    const form = editor.shadowRoot?.querySelector('ha-form') as HaForm;
    expect(form.data).toEqual({ ...DEFAULT_DATA, show_progress: false, color_autumn: [1, 1, 1] });
  });

  test("ha-form's value-changed does not leave the editor", async () => {
    const { editor, change } = await renderEditor();
    const outside = jest.fn();
    document.body.addEventListener('value-changed', outside);
    await change({ ...DEFAULT_DATA });
    document.body.removeEventListener('value-changed', outside);
    expect(outside).not.toHaveBeenCalled();
    expect(editor).toBeDefined();
  });
});

describe('colour conversion', () => {
  test('hexToRgb reads 6-digit hex in any case and nothing else', () => {
    expect(hexToRgb('#4cd137')).toEqual([76, 209, 55]);
    expect(hexToRgb('#4CD137')).toEqual([76, 209, 55]);
    expect(hexToRgb('#fff')).toBeUndefined();
    expect(hexToRgb('rgb(1, 2, 3)')).toBeUndefined();
    expect(hexToRgb(undefined)).toBeUndefined();
    expect(hexToRgb(42)).toBeUndefined();
  });

  test('rgbToHex pads, rounds and clamps the channels', () => {
    expect(rgbToHex([0, 15, 255])).toBe('#000fff');
    expect(rgbToHex([1.4, 300, -5])).toBe('#01ff00');
  });

  test.each([
    ['not an array', 'red'],
    ['two channels', [1, 2]],
    ['a text channel', [1, '2', 3]],
    ['a NaN channel', [1, NaN, 3]],
  ])('a colour value that is %s leaves the config colour untouched', (_label, value) => {
    const previous = baseConfig({ colors: { spring: 'lime' } });
    const config = formDataToConfig(previous, { ...DEFAULT_DATA, color_spring: value });
    expect(config.colors).toEqual({ spring: 'lime' });
  });

  test('configToFormData and formDataToConfig round-trip a config with defaults only', () => {
    const config = baseConfig();
    expect(formDataToConfig(config, configToFormData(config))).toEqual(config);
  });
});
