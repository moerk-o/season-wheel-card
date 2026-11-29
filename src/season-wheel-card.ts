import { LitElement, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { property, state } from 'lit/decorators.js';
import { normalizeConfig, type NormalizedConfig } from './data/config.js';
import { SOLSTICEHUB_PLATFORM, discoverSeasonSensors } from './data/discovery.js';
import { resolveWheelData, type ResolveResult } from './data/resolve.js';
import type { HomeAssistant } from './hass-types.js';
import { buildSentence, buildViewModel, hasCurrentPeriod } from './i18n/view-model.js';
import { setupLocalize, type TranslationKey } from './i18n/localize.js';
import { cardStyles } from './styles.js';
import {
  DEFAULT_COLORS,
  SEASON_ORDER,
  type SeasonId,
  type SeasonWheelCardConfig,
  type SentenceViewModel,
} from './types.js';
import { renderWheel } from './wheel/render.js';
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

/** The static API of the card-mod element that is used here (same in card-mod 3 and 4). */
type CardModConstructor = CustomElementConstructor & {
  applyToElement?: (
    element: HTMLElement,
    type: string,
    styles: unknown,
    variables: Record<string, unknown>,
    shadow: boolean,
    cls: string
  ) => unknown;
};

type ResolveFailure = Extract<ResolveResult, { ok: false }>;

export const CARD_ENTRY: CustomCardEntry = {
  type: 'season-wheel-card',
  name: 'Season Wheel Card',
  description: 'Shows the current season as a wheel with the previous and next season beside it.',
  preview: true,
};

/** Adds the card to the Lovelace card picker; a second load of the resource adds nothing. */
export function registerCustomCard(target: { customCards?: CustomCardEntry[] }): void {
  target.customCards = target.customCards ?? [];
  if (!target.customCards.some((entry) => entry.type === CARD_ENTRY.type)) {
    target.customCards.push(CARD_ENTRY);
  }
}

registerCustomCard(window);

/** Progress may be computed from the dates, so it has to move on even without a state change. */
export const REFRESH_INTERVAL_MS = 60 * 60 * 1000;

/** Home Assistant's own warning texts; invalid_state has none, so the card's text is used. */
const HA_WARNING_KEYS: Readonly<Partial<Record<ResolveFailure['reason'], string>>> = {
  entity_missing: 'ui.panel.lovelace.warning.entity_not_found',
  entity_unavailable: 'ui.panel.lovelace.warning.entity_unavailable',
};

const CARD_WARNING_KEYS: Readonly<Record<ResolveFailure['reason'], TranslationKey>> = {
  entity_missing: 'warning.entity_not_found',
  entity_unavailable: 'warning.entity_unavailable',
  invalid_state: 'warning.invalid_state',
};

// Fallback where CSS.supports is missing (jsdom): characters that could end the declaration, open
// a new rule or make it !important, which would beat card-mod.
const UNSAFE_CSS_VALUE = /[;{}!]/;

/** A colour value is written into a declaration, so it must be one complete, valid value. */
function isSafeColor(value: string): boolean {
  return typeof globalThis.CSS?.supports === 'function'
    ? globalThis.CSS.supports('color', value)
    : !UNSAFE_CSS_VALUE.test(value);
}

/** Declarations for every configured colour that differs from the default; empty when none does. */
export function colorOverrideCss(colors: Readonly<Record<SeasonId, string>>): string {
  const declarations = SEASON_ORDER.flatMap((id) => {
    const value = colors[id].trim();
    if (value === '' || value === DEFAULT_COLORS[id] || !isSafeColor(value)) {
      return [];
    }
    return [`--season-wheel-color-${id}: ${value};`];
  });
  return declarations.length > 0 ? `:where(ha-card) { ${declarations.join(' ')} }` : '';
}

// Kept on one line so that formatting adds no whitespace text nodes to the stylesheet or sentence.
// prettier-ignore
function colorStyle(cssText: string): TemplateResult {
  return html`<style>${cssText}</style>`;
}

// prettier-ignore
function sentenceBlock(sentence: SentenceViewModel): TemplateResult {
  return html`<div class="sentence">${sentence.main} <span class="sentence-next">${sentence.next}</span></div>`;
}

export class SeasonWheelCard extends LitElement {
  static styles = cardStyles;

  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected _config?: NormalizedConfig;

  /** The config as the user wrote it; card-mod gets it unchanged as its template variable. */
  private _rawConfig?: Readonly<Record<string, unknown>>;

  private _refreshTimer?: ReturnType<typeof setInterval>;

  private _cardModApplied = false;

  static getConfigElement(): HTMLElement {
    return document.createElement('season-wheel-card-editor');
  }

  /** Suggests a season sensor for the card picker preview, a SolsticeHub one first. */
  static getStubConfig(
    hass?: HomeAssistant,
    entities: readonly string[] = [],
    entitiesFallback: readonly string[] = []
  ): Pick<SeasonWheelCardConfig, 'entity'> {
    if (!hass) {
      return { entity: '' };
    }
    // Best first: the season sensor of a SolsticeHub calendar (its date sensors can be discovered),
    // then any sensor with a season progress, then any entity with a season state.
    const rank = (id: string): number | undefined => {
      const stateObj = hass.states[id];
      if (!stateObj || !(SEASON_ORDER as readonly string[]).includes(stateObj.state)) {
        return undefined;
      }
      const entry = hass.entities?.[id];
      if (entry?.platform === SOLSTICEHUB_PLATFORM && entry.translation_key === 'current_season') {
        return 0;
      }
      return 'season_progress' in stateObj.attributes ? 1 : 2;
    };
    const candidates = [...entities, ...entitiesFallback, ...Object.keys(hass.states)].flatMap(
      (id) => {
        const value = rank(id);
        return value === undefined ? [] : [{ id, value }];
      }
    );
    const best = Math.min(...candidates.map((candidate) => candidate.value));
    const pick = candidates.find((candidate) => candidate.value === best);
    return { entity: pick?.id ?? '' };
  }

  setConfig(config: unknown): void {
    this._config = normalizeConfig(config);
    this._rawConfig = config as Readonly<Record<string, unknown>>;
  }

  // Suggestions only (konzept.md appendix D, rule 3); the card is as tall as its content.
  getCardSize(): number {
    return 7;
  }

  getGridOptions(): GridOptions {
    return { columns: 12, rows: 'auto', min_columns: 6 };
  }

  connectedCallback(): void {
    super.connectedCallback();
    this._refreshTimer = setInterval(() => this.requestUpdate(), REFRESH_INTERVAL_MS);
    // A card moved in the DOM before card-mod was loaded gets another chance; the first connect
    // is handled by firstUpdated.
    if (this.hasUpdated) {
      this._applyCardMod();
    }
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this._refreshTimer);
    this._refreshTimer = undefined;
  }

  // The card's own DOM is complete after the first render (appendix D, rule 2); this only adds
  // card-mod's element once card-mod is loaded, which may be later than this card.
  protected firstUpdated(): void {
    this._applyCardMod();
  }

  private _applyCardMod(): void {
    const rawConfig = this._rawConfig;
    if (!rawConfig?.card_mod) {
      return;
    }
    void customElements.whenDefined('card-mod').then(() => {
      // A card removed while card-mod was loading is left alone; it may have been replaced.
      if (this._cardModApplied || !this.isConnected) {
        return;
      }
      // Looked up instead of taking the promise value: older browsers resolve with undefined.
      const cardMod: CardModConstructor | undefined = customElements.get('card-mod');
      if (typeof cardMod?.applyToElement !== 'function') {
        return;
      }
      cardMod.applyToElement(
        this,
        'card',
        rawConfig.card_mod,
        { config: rawConfig },
        true,
        'type-custom-season-wheel-card'
      );
      this._cardModApplied = true;
    });
  }

  /** Home Assistant replaces hass on every state change anywhere; only ours matter (step 4). */
  protected shouldUpdate(changed: PropertyValues<this>): boolean {
    const oldHass: HomeAssistant | undefined = changed.get('hass');
    const hass = this.hass;
    const config = this._config;
    if (changed.size !== 1 || !oldHass || !hass || !config) {
      return true;
    }
    if (
      oldHass.language !== hass.language ||
      oldHass.locale !== hass.locale ||
      oldHass.entities !== hass.entities ||
      oldHass.localize !== hass.localize ||
      oldHass.formatEntityState !== hass.formatEntityState
    ) {
      return true;
    }
    return this._involvedEntities(config, hass).some(
      (id) => oldHass.states[id] !== hass.states[id]
    );
  }

  private _involvedEntities(config: NormalizedConfig, hass: HomeAssistant): string[] {
    const ids = [config.entity];
    if (config.progress) {
      ids.push(config.progress.entity);
    }
    for (const sources of Object.values(config.seasons)) {
      for (const source of [sources.next_start, sources.last_start]) {
        if (source) {
          ids.push(source.entity);
        }
      }
    }
    ids.push(...Object.values(discoverSeasonSensors(hass, config.entity)));
    return ids;
  }

  private _warning(failure: ResolveFailure, hass: HomeAssistant): string {
    const { reason, entity } = failure;
    const haKey = HA_WARNING_KEYS[reason];
    const localized = haKey && hass.localize ? hass.localize(haKey, { entity }) : '';
    return localized || setupLocalize(hass)(CARD_WARNING_KEYS[reason], { entity });
  }

  protected render(): TemplateResult {
    const config = this._config;
    const hass = this.hass;
    if (!config || !hass) {
      return html`<ha-card></ha-card>`;
    }
    const result = resolveWheelData(config, hass);
    if (!result.ok && config.entity === '') {
      return html`<ha-card>
        <ha-alert alert-type="info" class="hint"
          >${setupLocalize(hass)('hint.select_entity')}</ha-alert
        >
      </ha-card>`;
    }
    if (!result.ok) {
      return html`<ha-card>
        <ha-alert alert-type="warning" class="warning">${this._warning(result, hass)}</ha-alert>
      </ha-card>`;
    }
    // A stylesheet, not a style attribute (appendix D, rule 6). It sets the colours on ha-card with
    // :where(ha-card), which beats the defaults inherited from :host. card-mod's
    // ha-card { --season-wheel-color-...: ... } beats it by specificity, whether card-mod puts its
    // <style> before (card-mod 4) or after this one in the shadow root.
    const colorCss = colorOverrideCss(config.colors);
    // Without a known period there is no sentence at all (konzept.md section 6, step 3).
    const sentence =
      config.show_sentence && hasCurrentPeriod(result.data)
        ? buildSentence(result.data, hass)
        : undefined;
    return html`<ha-card>
      ${colorCss ? colorStyle(colorCss) : nothing}
      ${renderWheel(buildViewModel(result.data, config, hass))}
      ${sentence ? sentenceBlock(sentence) : nothing}
    </ha-card>`;
  }
}

// A resource loaded twice (e.g. once as module, once with a cache-busting query) must not throw.
if (!customElements.get('season-wheel-card')) {
  customElements.define('season-wheel-card', SeasonWheelCard);
}
