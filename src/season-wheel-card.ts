import { LitElement, html, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { normalizeConfig, type NormalizedConfig } from './data/config.js';
import type { HomeAssistant } from './hass-types.js';
import { cardStyles } from './styles.js';
import type { SeasonWheelCardConfig } from './types.js';
import './editor.js';

export interface CustomCardEntry {
  type: string;
  name: string;
  description: string;
  preview: boolean;
}

export interface GridOptions {
  columns: number;
  rows: number | 'auto';
  min_columns: number;
}

declare global {
  interface Window {
    customCards?: CustomCardEntry[];
  }
  interface HTMLElementTagNameMap {
    'season-wheel-card': SeasonWheelCard;
  }
}

export const CARD_ENTRY: CustomCardEntry = {
  type: 'season-wheel-card',
  name: 'Season Wheel Card',
  description: 'Shows the current season as a wheel with the previous and next season beside it.',
  preview: true,
};

/** Adds the card to the Lovelace card picker. */
export function registerCustomCard(target: { customCards?: CustomCardEntry[] }): void {
  target.customCards = target.customCards ?? [];
  target.customCards.push(CARD_ENTRY);
}

registerCustomCard(window);

@customElement('season-wheel-card')
export class SeasonWheelCard extends LitElement {
  static styles = cardStyles;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected _config?: NormalizedConfig;

  static getConfigElement(): HTMLElement {
    return document.createElement('season-wheel-card-editor');
  }

  static getStubConfig(): Pick<SeasonWheelCardConfig, 'entity'> {
    return { entity: '' };
  }

  setConfig(config: unknown): void {
    this._config = normalizeConfig(config);
  }

  // Suggestions only (konzept.md appendix D, rule 3); the card is as tall as its content.
  getCardSize(): number {
    return 8;
  }

  getGridOptions(): GridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  protected render(): TemplateResult {
    return html`<ha-card><div class="placeholder">Season Wheel Card</div></ha-card>`;
  }
}
