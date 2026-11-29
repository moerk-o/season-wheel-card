import { css, unsafeCSS } from 'lit';
import { DEFAULT_COLORS, SEASON_ORDER } from './types.js';

// Built from the constants so the stylesheet and the editor defaults cannot drift apart.
const seasonColorDefaults = unsafeCSS(
  SEASON_ORDER.map((id) => `--season-wheel-color-${id}: ${DEFAULT_COLORS[id]};`).join('\n')
);
const sliceFills = unsafeCSS(
  SEASON_ORDER.map((id) => `.slice.${id} { fill: var(--season-wheel-color-${id}); }`).join('\n')
);

export const cardStyles = css`
  /*
   * The season colours are declared on the host and inherited into ha-card, so that the colors
   * option can set them on ha-card itself with :where(ha-card) (zero specificity, see
   * colorOverrideCss) and card-mod's ha-card { --season-wheel-color-...: ... } still beats that by
   * specificity, wherever card-mod puts its <style> in the shadow root.
   */
  :host {
    display: block;
    ${seasonColorDefaults}
  }

  /*
   * A column flexbox so that a height given to ha-card by card-mod shrinks the wheel instead of
   * pushing the sentence out of the card (appendix D, rule 3); the card sets no height itself.
   */
  ha-card {
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    overflow: hidden;
  }

  /*
   * Theme variables (konzept.md appendix D, rule 4). :where() gives the defaults zero specificity:
   * Lit's adopted stylesheet is ordered after card-mod's <style>, so a plain ha-card selector
   * would win the tie and card-mod's ha-card { --season-wheel-...: ... } would have no effect.
   */
  :where(ha-card) {
    --season-wheel-opacity-current: 0.72;
    --season-wheel-opacity-neighbor: 0.6;
    --season-wheel-divider-color: var(--ha-card-background, var(--card-background-color, #1d1f25));
    --season-wheel-divider-width: 2;
    --season-wheel-progress-color: #fff;
    --season-wheel-progress-opacity: 0.9;
    --season-wheel-progress-track-color: rgba(20, 21, 26, 0.35);
    --season-wheel-progress-width: 5;
    --season-wheel-text-color: #fff;
    --season-wheel-text-outline: rgba(20, 21, 26, 0.55);
    --season-wheel-text-outline-width: 3;
    --season-wheel-text-outline-width-neighbor: 2;
    --season-wheel-font-name: 26px;
    --season-wheel-font-percent: 20px;
    --season-wheel-font-date: 14px;
    --season-wheel-font-until: 12px;
    --season-wheel-font-neighbor-name: 14px;
    --season-wheel-font-neighbor-range: 11.5px;
    --season-wheel-icon-size: 32px;
    --season-wheel-icon-size-neighbor: 22px;
    --season-wheel-sentence-color: var(--primary-text-color, #e8e8ee);
    --season-wheel-sentence-next-color: var(--secondary-text-color, #9a9aa8);
    --season-wheel-font-sentence: 15px;
    --season-wheel-font-sentence-next: 13px;
  }

  /* The SVG fills the card width; its height follows from the viewBox (appendix D, rule 3). */
  svg.wheel {
    display: block;
    width: 100%;
    height: auto;
    /* A zero minimum lets the flex item shrink below its viewBox height in a fixed-height card. */
    flex: 1 1 auto;
    min-height: 0;
  }

  /* Slices: colour per season, opacity per position. */
  ${sliceFills}

  .slice.previous,
  .slice.next,
  .slice.hidden {
    opacity: var(--season-wheel-opacity-neighbor);
  }

  .slice.current {
    opacity: var(--season-wheel-opacity-current);
  }

  /* Progress: a thin line along the rim of the current field, stroked so CSS sets its width. */
  .progress-track {
    fill: none;
    stroke: var(--season-wheel-progress-track-color);
    stroke-width: var(--season-wheel-progress-width);
  }

  .progress {
    fill: none;
    stroke: var(--season-wheel-progress-color);
    stroke-opacity: var(--season-wheel-progress-opacity);
    stroke-width: var(--season-wheel-progress-width);
    stroke-linecap: butt;
  }

  .progress-dot {
    fill: var(--season-wheel-progress-color);
  }

  .divider {
    stroke: var(--season-wheel-divider-color);
    stroke-width: var(--season-wheel-divider-width);
  }

  /* Text */
  .text text {
    fill: var(--season-wheel-text-color);
  }

  .text.current text {
    stroke: var(--season-wheel-text-outline);
    stroke-width: var(--season-wheel-text-outline-width);
    stroke-linejoin: round;
    paint-order: stroke;
  }

  /* Neighbour text sits on the pale 60 % slices, which a light theme makes paler still. */
  .text.neighbor text {
    stroke: var(--season-wheel-text-outline);
    stroke-width: var(--season-wheel-text-outline-width-neighbor);
    stroke-linejoin: round;
    paint-order: stroke;
  }

  .text.current .name {
    font-size: var(--season-wheel-font-name);
    font-weight: 700;
  }

  .text.current .percent {
    font-size: var(--season-wheel-font-percent);
    font-weight: 700;
  }

  .text.current .start,
  .text.current .end {
    font-size: var(--season-wheel-font-date);
  }

  .text.current .until {
    font-size: var(--season-wheel-font-until);
  }

  .text.neighbor .name {
    font-size: var(--season-wheel-font-neighbor-name);
    font-weight: 600;
  }

  .text.neighbor .range {
    font-size: var(--season-wheel-font-neighbor-range);
  }

  /* Icons: the foreignObject box is geometry; a larger icon size may spill over it, centred. */
  .icon {
    overflow: visible;
  }

  .icon ha-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    height: 100%;
    color: var(--season-wheel-text-color);
    --mdc-icon-size: var(--season-wheel-icon-size);
  }

  .text.neighbor .icon ha-icon {
    --mdc-icon-size: var(--season-wheel-icon-size-neighbor);
  }

  /* The sentence is plain HTML below the wheel (appendix D, rule 8). */
  .sentence {
    padding: 4px 16px 12px;
    text-align: center;
    color: var(--season-wheel-sentence-color);
    font-size: var(--season-wheel-font-sentence);
  }

  .sentence-next {
    display: block;
    margin-top: 4px;
    color: var(--season-wheel-sentence-next-color);
    font-size: var(--season-wheel-font-sentence-next);
  }
`;
