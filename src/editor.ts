import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant } from './hass-types.js';
import { pickLocale, t, type Locale } from './i18n/translations.js';
import {
  DEFAULT_COLORS,
  SEASON_ORDER,
  type SeasonId,
  type SeasonWheelCardConfig,
} from './types.js';

/** The part of Home Assistant's card helpers that is needed to load the entities card editor. */
interface CardHelpers {
  createCardElement(config: Record<string, unknown>): HTMLElement | Promise<HTMLElement>;
}

interface LovelaceCardClass {
  getConfigElement?: () => HTMLElement | Promise<HTMLElement>;
}

declare global {
  interface Window {
    loadCardHelpers?: () => Promise<CardHelpers>;
  }
  interface HTMLElementTagNameMap {
    'season-wheel-card-editor': SeasonWheelCardEditor;
  }
}

/**
 * ha-entity-picker is only defined once Home Assistant has loaded an editor that uses it. Loading
 * the editor of the built-in entities card defines it (same approach as the YearTimelineCard).
 * Failures are ignored: the editor then shows no picker, the YAML editor still works.
 */
export async function loadEntityPicker(): Promise<void> {
  if (customElements.get('ha-entity-picker')) {
    return;
  }
  try {
    const helpers = await window.loadCardHelpers?.();
    if (!helpers) {
      return;
    }
    const card = await helpers.createCardElement({ type: 'entities', entities: [] });
    await (card.constructor as LovelaceCardClass).getConfigElement?.();
  } catch {
    // Outside Home Assistant (or with a changed frontend) there is nothing to load.
  }
}

type SwitchKey = 'show_progress' | 'show_percent' | 'show_sentence';

const SWITCHES: readonly SwitchKey[] = ['show_progress', 'show_percent', 'show_sentence'];

const ENTITY_DOMAINS = ['sensor'];

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/** HA's switch and text field expose these properties on the event target. */
interface CheckedTarget {
  checked: boolean;
}

interface ValueTarget {
  value: string;
}

@customElement('season-wheel-card-editor')
export class SeasonWheelCardEditor extends LitElement {
  static styles = css`
    .editor {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    ha-entity-picker,
    ha-textfield {
      display: block;
      width: 100%;
    }

    .colors {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .colors-title {
      margin: 0;
      font-size: 1em;
      font-weight: 500;
    }

    .color-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .color-row ha-textfield {
      flex: 1 1 auto;
      min-width: 0;
    }

    .color-row input[type='color'] {
      flex: none;
      width: 48px;
      height: 40px;
      padding: 0;
      border: none;
      background: none;
      cursor: pointer;
    }

    .note {
      margin: 0;
      color: var(--secondary-text-color);
      font-size: 0.9em;
    }
  `;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected _config?: SeasonWheelCardConfig;

  setConfig(config: SeasonWheelCardConfig): void {
    this._config = config;
  }

  connectedCallback(): void {
    super.connectedCallback();
    void loadEntityPicker();
  }

  protected render(): TemplateResult | typeof nothing {
    const config = this._config;
    if (!config) {
      return nothing;
    }
    const locale: Locale = this.hass ? pickLocale(this.hass) : 'en';
    return html`<div class="editor">
      <ha-entity-picker
        .hass=${this.hass}
        .value=${config.entity}
        .includeDomains=${ENTITY_DOMAINS}
        .label=${t(locale, 'editor.entity')}
        .helper=${t(locale, 'editor.entity_helper')}
        allow-custom-entity
        @value-changed=${(ev: CustomEvent<{ value?: string }>): void => this._entityChanged(ev)}
      ></ha-entity-picker>
      ${SWITCHES.map(
        (key) =>
          html`<ha-formfield class=${key} .label=${t(locale, `editor.${key}`)}>
            <ha-switch
              .checked=${config[key] !== false}
              @change=${(ev: Event): void => this._switchChanged(key, ev)}
            ></ha-switch>
          </ha-formfield>`
      )}
      <div class="colors">
        <p class="colors-title">${t(locale, 'editor.colors')}</p>
        ${SEASON_ORDER.map((id) => this._colorRow(id, locale))}
      </div>
      <p class="note">${t(locale, 'editor.yaml_only')}</p>
    </div>`;
  }

  private _colorRow(id: SeasonId, locale: Locale): TemplateResult {
    const value = this._config?.colors?.[id] ?? '';
    const name = t(locale, `season.${id}`);
    return html`<div class=${`color-row ${id}`}>
      <input
        type="color"
        aria-label=${name}
        .value=${HEX_COLOR.test(value) ? value : DEFAULT_COLORS[id]}
        @input=${(ev: Event): void => this._colorChanged(id, ev)}
      />
      <ha-textfield
        .label=${name}
        .value=${value}
        .placeholder=${DEFAULT_COLORS[id]}
        @input=${(ev: Event): void => this._colorChanged(id, ev)}
        @change=${(ev: Event): void => this._colorChanged(id, ev)}
      ></ha-textfield>
    </div>`;
  }

  private _entityChanged(ev: CustomEvent<{ value?: string }>): void {
    const entity = ev.detail.value ?? '';
    this._update((config) => {
      config.entity = entity;
    });
  }

  private _switchChanged(key: SwitchKey, ev: Event): void {
    const checked = (ev.target as unknown as CheckedTarget).checked;
    this._update((config) => {
      // The default is on, so only a switched-off option is written into the YAML.
      if (checked) {
        delete config[key];
      } else {
        config[key] = false;
      }
    });
  }

  private _colorChanged(id: SeasonId, ev: Event): void {
    const value = (ev.target as unknown as ValueTarget).value.trim();
    // The text field reports a typed value by input and again by change; only a new value counts.
    if (value === (this._config?.colors?.[id] ?? '')) {
      return;
    }
    this._update((config) => {
      const colors = { ...config.colors };
      if (value === '') {
        delete colors[id];
      } else {
        colors[id] = value;
      }
      if (Object.keys(colors).length > 0) {
        config.colors = colors;
      } else {
        delete config.colors;
      }
    });
  }

  /** Works on a copy, so keys the editor does not know (YAML-only options) are kept as written. */
  private _update(change: (config: SeasonWheelCardConfig) => void): void {
    const config = { ...this._config } as SeasonWheelCardConfig;
    change(config);
    this._config = config;
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true })
    );
  }
}
