import { SeasonWheelCardEditor, loadEntityPicker } from '../../src/editor';
import type { SeasonWheelCardConfig } from '../../src/types';
import { HomeAssistantMock, flushPromises } from '../helpers';

const ENTITY = 'sensor.four_seasons_astronomical_current_season';

/** Options only YAML can set; the editor must hand them back untouched. */
const YAML_ONLY = {
  progress: { entity: 'sensor.progress', attribute: 'percent' },
  seasons: { spring: { next_start: { entity: 'sensor.spring' } } },
  icons: { winter: 'mdi:snowman' },
  card_mod: { style: 'ha-card { background: none; }' },
};

function baseConfig(overrides: Record<string, unknown> = {}): SeasonWheelCardConfig {
  return { type: 'custom:season-wheel-card', entity: ENTITY, ...overrides };
}

interface Rendered {
  editor: SeasonWheelCardEditor;
  /** The config of every config-changed event, in order. */
  changes: SeasonWheelCardConfig[];
  root: ShadowRoot;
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
  return { editor, changes, root: editor.shadowRoot as ShadowRoot };
}

/** Properties the editor sets on the Home Assistant elements (undefined in jsdom). */
type HaElement = HTMLElement & Record<string, unknown>;

function el(root: ShadowRoot, selector: string): HaElement {
  const found = root.querySelector(selector);
  if (!found) {
    throw new Error(`no element ${selector}`);
  }
  return found as HaElement;
}

function toggle(root: ShadowRoot, key: string, checked: boolean): void {
  const toggleSwitch = el(root, `ha-formfield.${key} ha-switch`);
  toggleSwitch.checked = checked;
  toggleSwitch.dispatchEvent(new Event('change'));
}

function typeColor(root: ShadowRoot, id: string, value: string, eventType = 'change'): void {
  const field = el(root, `.color-row.${id} ha-textfield`);
  field.value = value;
  field.dispatchEvent(new Event(eventType));
}

describe('editor rendering', () => {
  test('renders nothing before setConfig', async () => {
    const editor = document.createElement('season-wheel-card-editor');
    document.body.appendChild(editor);
    await editor.updateComplete;
    expect(editor.shadowRoot?.querySelector('.editor')).toBeNull();
  });

  test('the entity picker gets hass, value, sensor domain and the custom-entity flag', async () => {
    const { editor, root } = await renderEditor();
    const picker = el(root, 'ha-entity-picker');
    expect(picker.hass).toBe(editor.hass);
    expect(picker.value).toBe(ENTITY);
    expect(picker.includeDomains).toEqual(['sensor']);
    expect(picker.hasAttribute('allow-custom-entity')).toBe(true);
  });

  test.each([
    [
      'en',
      'Season entity',
      'Sensor whose state is spring, summer, autumn or winter (SolsticeHub: Current season)',
      ['Show progress as fill', 'Show percentage', 'Show sentence below the wheel'],
      'Colors',
      ['Spring', 'Summer', 'Autumn', 'Winter'],
    ],
    [
      'de',
      'Jahreszeit-Entität',
      'Sensor mit dem Zustand spring, summer, autumn oder winter (SolsticeHub: Aktuelle Jahreszeit)',
      ['Fortschritt als Füllung anzeigen', 'Prozentzahl anzeigen', 'Satz unter dem Kreis anzeigen'],
      'Farben',
      ['Frühling', 'Sommer', 'Herbst', 'Winter'],
    ],
  ])('labels in %s', async (language, entity, helper, switches, colors, seasons) => {
    const { root } = await renderEditor(baseConfig(), language);
    expect(el(root, 'ha-entity-picker').label).toBe(entity);
    expect(el(root, 'ha-entity-picker').helper).toBe(helper);
    expect(
      Array.from(root.querySelectorAll('ha-formfield'), (f) => (f as HaElement).label)
    ).toEqual(switches);
    expect(el(root, '.colors-title').textContent).toBe(colors);
    expect(
      Array.from(root.querySelectorAll('.color-row ha-textfield'), (f) => (f as HaElement).label)
    ).toEqual(seasons);
    expect(
      Array.from(root.querySelectorAll('.color-row input'), (input) =>
        input.getAttribute('aria-label')
      )
    ).toEqual(seasons);
    expect(el(root, '.note').textContent).toContain('progress, seasons');
    expect(el(root, '.note').textContent).toContain('icons');
    expect(el(root, '.note').textContent).toContain('YAML');
  });

  test('without hass the labels are english', async () => {
    const { root } = await renderEditor(baseConfig(), null);
    expect(el(root, 'ha-entity-picker').label).toBe('Season entity');
  });

  test('switches are on when the keys are absent and off only for false', async () => {
    const { root } = await renderEditor(baseConfig({ show_percent: false, show_sentence: true }));
    const checked = (key: string): unknown => el(root, `ha-formfield.${key} ha-switch`).checked;
    expect(checked('show_progress')).toBe(true);
    expect(checked('show_percent')).toBe(false);
    expect(checked('show_sentence')).toBe(true);
  });

  test('colour inputs show the configured hex value or the default, text fields the raw value', async () => {
    const { root } = await renderEditor(
      baseConfig({ colors: { spring: '#00FF00', summer: 'gold' } })
    );
    const picker = (id: string): string =>
      (el(root, `.color-row.${id} input`) as unknown as HTMLInputElement).value;
    const text = (id: string): unknown => el(root, `.color-row.${id} ha-textfield`).value;
    expect(el(root, '.color-row.spring input').getAttribute('type')).toBe('color');
    expect(picker('spring')).toBe('#00ff00');
    expect(picker('summer')).toBe('#fbc531');
    expect(picker('winter')).toBe('#54a0ff');
    expect(text('spring')).toBe('#00FF00');
    expect(text('summer')).toBe('gold');
    expect(text('winter')).toBe('');
    expect(el(root, '.color-row.winter ha-textfield').placeholder).toBe('#54a0ff');
  });
});

describe('editor changes', () => {
  test('picking an entity writes it and keeps the YAML-only options', async () => {
    const config = baseConfig(YAML_ONLY);
    const { root, changes } = await renderEditor(config);
    el(root, 'ha-entity-picker').dispatchEvent(
      new CustomEvent('value-changed', { detail: { value: 'sensor.other_season' } })
    );
    expect(changes).toEqual([{ ...config, entity: 'sensor.other_season' }]);
    expect(changes[0]).not.toBe(config);
    expect(changes[0]?.card_mod).toBe(YAML_ONLY.card_mod);
  });

  test('clearing the entity writes an empty entity', async () => {
    const { root, changes } = await renderEditor();
    el(root, 'ha-entity-picker').dispatchEvent(new CustomEvent('value-changed', { detail: {} }));
    expect(changes).toEqual([baseConfig({ entity: '' })]);
  });

  test.each(['show_progress', 'show_percent', 'show_sentence'])(
    'switching %s off writes false, switching it on removes the key',
    async (key) => {
      const config = baseConfig(YAML_ONLY);
      const { root, changes } = await renderEditor(config);
      toggle(root, key, false);
      expect(changes[0]).toEqual({ ...config, [key]: false });
      toggle(root, key, true);
      expect(changes[1]).toEqual(config);
      expect(changes[1]).not.toHaveProperty(key);
    }
  );

  test('the colour input writes colors.<id>', async () => {
    const config = baseConfig(YAML_ONLY);
    const { root, changes } = await renderEditor(config);
    const input = el(root, '.color-row.autumn input') as unknown as HTMLInputElement;
    input.value = '#112233';
    input.dispatchEvent(new Event('input'));
    expect(changes).toEqual([{ ...config, colors: { autumn: '#112233' } }]);
  });

  test('the text field writes any CSS colour and keeps the other colours', async () => {
    const { root, changes } = await renderEditor(baseConfig({ colors: { spring: 'lime' } }));
    typeColor(root, 'winter', ' rgb(0, 0, 255) ', 'input');
    expect(changes).toEqual([baseConfig({ colors: { spring: 'lime', winter: 'rgb(0, 0, 255)' } })]);
  });

  test('change after input with the same value dispatches nothing more', async () => {
    const { root, changes } = await renderEditor();
    typeColor(root, 'summer', 'gold', 'input');
    await Promise.resolve();
    typeColor(root, 'summer', 'gold', 'change');
    expect(changes).toHaveLength(1);
  });

  test('emptying a text field removes the colour, and the empty colors object', async () => {
    const config = baseConfig({ ...YAML_ONLY, colors: { spring: 'lime', winter: 'navy' } });
    const { root, changes } = await renderEditor(config);
    typeColor(root, 'spring', '');
    expect(changes[0]).toEqual({ ...config, colors: { winter: 'navy' } });
    typeColor(root, 'winter', '  ');
    expect(changes[1]).toEqual({ ...YAML_ONLY, type: config.type, entity: ENTITY });
    expect(changes[1]).not.toHaveProperty('colors');
  });

  test('emptying an unset colour dispatches nothing', async () => {
    const { root, changes } = await renderEditor();
    typeColor(root, 'spring', '');
    expect(changes).toEqual([]);
  });

  test('changes build on each other', async () => {
    const { root, changes } = await renderEditor();
    toggle(root, 'show_sentence', false);
    typeColor(root, 'autumn', 'orange');
    expect(changes[1]).toEqual(baseConfig({ show_sentence: false, colors: { autumn: 'orange' } }));
  });
});

describe('loadEntityPicker', () => {
  afterEach(() => {
    delete window.loadCardHelpers;
  });

  test('does nothing outside Home Assistant', async () => {
    await expect(loadEntityPicker()).resolves.toBeUndefined();
  });

  test('loads the entities card editor through the card helpers when the editor connects', async () => {
    const getConfigElement = jest.fn(() => document.createElement('div'));
    class EntitiesCard extends HTMLElement {
      static getConfigElement = getConfigElement;
    }
    customElements.define('test-entities-card', EntitiesCard);
    const createCardElement = jest.fn(() => new EntitiesCard());
    window.loadCardHelpers = jest.fn(() => Promise.resolve({ createCardElement }));

    await renderEditor();
    await flushPromises();
    expect(createCardElement).toHaveBeenCalledWith({ type: 'entities', entities: [] });
    expect(getConfigElement).toHaveBeenCalledTimes(1);
  });

  test('a card without getConfigElement is accepted', async () => {
    window.loadCardHelpers = jest.fn(() =>
      Promise.resolve({ createCardElement: () => document.createElement('div') })
    );
    await expect(loadEntityPicker()).resolves.toBeUndefined();
  });

  test('missing helpers and failures do not throw', async () => {
    window.loadCardHelpers = jest.fn(() => Promise.resolve(undefined as never));
    await expect(loadEntityPicker()).resolves.toBeUndefined();
    window.loadCardHelpers = jest.fn(() => Promise.reject(new Error('no helpers')));
    await expect(loadEntityPicker()).resolves.toBeUndefined();
  });

  // Last in this file: the definition cannot be undone.
  test('skips loading when ha-entity-picker is already defined', async () => {
    customElements.define('ha-entity-picker', class extends HTMLElement {});
    window.loadCardHelpers = jest.fn();
    await loadEntityPicker();
    expect(window.loadCardHelpers).not.toHaveBeenCalled();
  });
});
