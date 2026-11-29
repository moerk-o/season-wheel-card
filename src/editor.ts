import { LitElement, html, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import type { HomeAssistant } from './hass-types.js';
import type { SeasonWheelCardConfig } from './types.js';

declare global {
  interface HTMLElementTagNameMap {
    'season-wheel-card-editor': SeasonWheelCardEditor;
  }
}

@customElement('season-wheel-card-editor')
export class SeasonWheelCardEditor extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected _config?: SeasonWheelCardConfig;

  setConfig(config: SeasonWheelCardConfig): void {
    this._config = config;
  }

  protected render(): TemplateResult {
    return html`<div></div>`;
  }
}
