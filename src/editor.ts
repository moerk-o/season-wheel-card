import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { HomeAssistant } from './hass-types.js';
import { setupLocalize, type LocalizeFunc, type TranslationKey } from './i18n/localize.js';
import {
  DEFAULT_COLORS,
  SEASON_ORDER,
  type SeasonId,
  type SeasonWheelCardConfig,
} from './types.js';

declare global {
  interface HTMLElementTagNameMap {
    'season-wheel-card-editor': SeasonWheelCardEditor;
  }
}

type SwitchKey = 'show_progress' | 'show_percent' | 'show_sentence';
type ColorKey = `color_${SeasonId}`;
type Rgb = [number, number, number];

const SWITCHES: readonly SwitchKey[] = ['show_progress', 'show_percent', 'show_sentence'];

const colorKey = (id: SeasonId): ColorKey => `color_${id}`;

/** One field of Home Assistant's ha-form schema, as far as this editor uses it. */
export interface FormSchemaField {
  name: string;
  required?: boolean;
  selector: Record<string, Record<string, unknown>>;
}

/** The flat object ha-form edits; the card config is derived from it and back. */
export type EditorFormData = { entity: string } & Record<SwitchKey, boolean> &
  Partial<Record<ColorKey, Rgb>>;

export const FORM_SCHEMA: readonly FormSchemaField[] = [
  { name: 'entity', required: true, selector: { entity: { domain: 'sensor' } } },
  ...SWITCHES.map((name) => ({ name, selector: { boolean: {} } })),
  ...SEASON_ORDER.map((id) => ({ name: colorKey(id), selector: { color_rgb: {} } })),
];

const LABEL_KEYS: ReadonlyMap<string, TranslationKey> = new Map<string, TranslationKey>([
  ['entity', 'editor.entity'],
  ...SWITCHES.map((name): [string, TranslationKey] => [name, `editor.${name}`]),
  ...SEASON_ORDER.map((id): [string, TranslationKey] => [colorKey(id), `editor.color_${id}`]),
]);

const HELPER_KEYS: ReadonlyMap<string, TranslationKey> = new Map<string, TranslationKey>([
  ['entity', 'editor.entity_helper'],
]);

const HEX_COLOR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

/** The colour picker shows only 6-digit hex values; any other CSS colour has no RGB form here. */
export function hexToRgb(value: unknown): Rgb | undefined {
  const match = typeof value === 'string' ? HEX_COLOR.exec(value) : null;
  if (!match) {
    return undefined;
  }
  const [, r, g, b] = match as unknown as [string, string, string, string];
  return [parseInt(r, 16), parseInt(g, 16), parseInt(b, 16)];
}

function isRgb(value: unknown): value is Rgb {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((channel) => typeof channel === 'number' && Number.isFinite(channel))
  );
}

export function rgbToHex(rgb: Rgb): string {
  const channel = (value: number): string =>
    Math.min(255, Math.max(0, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${rgb.map(channel).join('')}`;
}

export function configToFormData(config: SeasonWheelCardConfig): EditorFormData {
  const data: EditorFormData = {
    entity: config.entity,
    show_progress: config.show_progress !== false,
    show_percent: config.show_percent !== false,
    show_sentence: config.show_sentence !== false,
  };
  for (const id of SEASON_ORDER) {
    const rgb = hexToRgb(config.colors?.[id] ?? DEFAULT_COLORS[id]);
    if (rgb) {
      data[colorKey(id)] = rgb;
    }
  }
  return data;
}

/**
 * Builds the next config from the previous one and the form data. Works on a copy, so keys the
 * form does not know (YAML-only options) stay as written. Defaults are left out of the YAML.
 */
export function formDataToConfig(
  previous: SeasonWheelCardConfig,
  data: Readonly<Record<string, unknown>>
): SeasonWheelCardConfig {
  const config: SeasonWheelCardConfig = {
    ...previous,
    entity: typeof data.entity === 'string' ? data.entity : '',
  };
  for (const key of SWITCHES) {
    if (data[key] === false) {
      config[key] = false;
    } else {
      delete config[key];
    }
  }
  const colors: Partial<Record<SeasonId, string>> = { ...previous.colors };
  for (const id of SEASON_ORDER) {
    const value = data[colorKey(id)];
    // No RGB value: the config holds a non-hex CSS colour (or none) that the picker cannot show.
    if (!isRgb(value)) {
      continue;
    }
    const hex = rgbToHex(value);
    if (hex === DEFAULT_COLORS[id]) {
      delete colors[id];
    } else {
      colors[id] = hex;
    }
  }
  if (Object.keys(colors).length > 0) {
    config.colors = colors;
  } else {
    delete config.colors;
  }
  return config;
}

export class SeasonWheelCardEditor extends LitElement {
  static styles = css`
    .note {
      margin: 16px 0 0;
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }
  `;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected _config?: SeasonWheelCardConfig;

  setConfig(config: SeasonWheelCardConfig): void {
    this._config = config;
  }

  /** Without hass (not yet set by the dialog) the texts are English. */
  private get _localize(): LocalizeFunc {
    return setupLocalize(this.hass);
  }

  private readonly _computeLabel = (field: { name: string }): string => {
    const key = LABEL_KEYS.get(field.name);
    return key ? this._localize(key) : field.name;
  };

  private readonly _computeHelper = (field: { name: string }): string | undefined => {
    const key = HELPER_KEYS.get(field.name);
    return key ? this._localize(key) : undefined;
  };

  protected render(): TemplateResult | typeof nothing {
    const config = this._config;
    if (!config) {
      return nothing;
    }
    return html`<ha-form
        .hass=${this.hass}
        .data=${configToFormData(config)}
        .schema=${FORM_SCHEMA}
        .computeLabel=${this._computeLabel}
        .computeHelper=${this._computeHelper}
        @value-changed=${(ev: CustomEvent<{ value: Record<string, unknown> }>): void =>
          this._valueChanged(config, ev)}
      ></ha-form>
      <p class="note">${this._localize('editor.yaml_only')}</p>`;
  }

  private _valueChanged(
    previous: SeasonWheelCardConfig,
    ev: CustomEvent<{ value: Record<string, unknown> }>
  ): void {
    // ha-form's own value-changed must not reach the dialog; it only listens for config-changed.
    ev.stopPropagation();
    const config = formDataToConfig(previous, ev.detail.value);
    this._config = config;
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true })
    );
  }
}

if (!customElements.get('season-wheel-card-editor')) {
  customElements.define('season-wheel-card-editor', SeasonWheelCardEditor);
}
