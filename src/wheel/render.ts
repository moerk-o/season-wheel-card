import { html, nothing, svg, type SVGTemplateResult, type TemplateResult } from 'lit';
import type { WheelViewModel } from '../types.js';
import { CENTER, RADIUS, VIEWBOX, arcPath, polar, round3, wedgePath } from './geometry.js';

/** Five equal parts of 72 degrees; the current season takes two of them (konzept.md appendix A). */
const PART = 72;
const CURRENT_START = -PART;
const CURRENT_SPAN = 2 * PART;
const DIVIDER_ANGLES = [-2 * PART, -PART, PART, 2 * PART] as const;

/** Below this fraction the progress line would be a hairline, so only its track is drawn. */
const MIN_PROGRESS = 0.005;

/** The progress line runs along the rim of the current field, centred in the mockup's 214–219 band. */
const PROGRESS_RADIUS = 216.5;
const PROGRESS_DOT_RADIUS = 5;

/** The disc is fully visible down to this y and fades to nothing at the bottom of the viewBox. */
const FADE_START_Y = 166;

export const FADE_MASK_ID = 'season-wheel-fade';
export const FADE_GRADIENT_ID = 'season-wheel-fade-gradient';

/** Baselines of the current season's text lines (appendix A). */
const CURRENT_TEXT_Y = { name: 104, percent: 130, start: 156, until: 172, end: 189 } as const;
const CURRENT_ICON = { size: 32, top: 40 } as const;

/** Neighbour labels sit at 62 % of the radius; offsets relative to that anchor follow the mockup. */
const NEIGHBOR_RADIUS = RADIUS * 0.62;
const NEIGHBOR_ANGLE = 103;
const NEIGHBOR_OFFSET = { iconTop: -39, name: 2, range: 19 } as const;
const NEIGHBOR_ICON_SIZE = 22;

type Neighbor = WheelViewModel['previous'];

function slice(classes: string, startDeg: number, endDeg: number): SVGTemplateResult {
  return svg`<path class=${classes} d=${wedgePath(startDeg, endDeg)}></path>`;
}

function divider(angleDeg: number): SVGTemplateResult {
  const rim = polar(RADIUS, angleDeg);
  return svg`<line class="divider" x1=${CENTER.x} y1=${CENTER.y} x2=${round3(rim.x)} y2=${round3(rim.y)}></line>`;
}

// ha-icon is an HTML element, so it needs a foreignObject to live inside the SVG.
function icon(name: string, centerX: number, top: number, size: number): SVGTemplateResult {
  return svg`<foreignObject class="icon" x=${round3(centerX - size / 2)} y=${round3(top)} width=${size} height=${size}><ha-icon icon=${name}></ha-icon></foreignObject>`;
}

function line(className: string, x: number, y: number, content: string): SVGTemplateResult {
  return svg`<text class=${className} x=${round3(x)} y=${round3(y)} text-anchor="middle">${content}</text>`;
}

function fadeDefs(): SVGTemplateResult {
  return svg`<defs>
    <linearGradient id=${FADE_GRADIENT_ID} x1="0" y1="0" x2="0" y2=${VIEWBOX.height} gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff"></stop>
      <stop offset=${round3(FADE_START_Y / VIEWBOX.height)} stop-color="#fff"></stop>
      <stop offset="1" stop-color="#fff" stop-opacity="0"></stop>
    </linearGradient>
    <mask id=${FADE_MASK_ID}>
      <rect x="0" y="0" width=${VIEWBOX.width} height=${VIEWBOX.height} fill=${`url(#${FADE_GRADIENT_ID})`}></rect>
    </mask>
  </defs>`;
}

/**
 * Progress as a thin line along the rim of the current field (entscheidungen.md point 21): a dark
 * track over the whole field and a light line from its start to the progress angle, with a dot.
 * Drawn after the dividers, unlike the mockup, so that the divider at +72 degrees does not cut
 * through the dot at 100 %.
 */
function progressLine(vm: WheelViewModel): SVGTemplateResult | typeof nothing {
  if (!vm.showProgress || vm.progress === undefined) {
    return nothing;
  }
  const fraction = Math.min(Math.max(vm.progress, 0), 1);
  const track = svg`<path class="progress-track" d=${arcPath(CURRENT_START, CURRENT_START + CURRENT_SPAN, PROGRESS_RADIUS)}></path>`;
  if (fraction <= MIN_PROGRESS) {
    return track;
  }
  const angle = CURRENT_START + CURRENT_SPAN * fraction;
  const dot = polar(PROGRESS_RADIUS, angle);
  return svg`${track}
    <path class="progress" d=${arcPath(CURRENT_START, angle, PROGRESS_RADIUS)}></path>
    <circle class="progress-dot" cx=${round3(dot.x)} cy=${round3(dot.y)} r=${PROGRESS_DOT_RADIUS}></circle>`;
}

function disc(vm: WheelViewModel): SVGTemplateResult {
  const { current, previous, next, hidden } = vm;
  return svg`<g class="disc" mask=${`url(#${FADE_MASK_ID})`}>
    ${slice(`slice previous ${previous.id}`, -2 * PART, -PART)}
    ${slice(`slice next ${next.id}`, PART, 2 * PART)}
    ${slice(`slice hidden ${hidden.id}`, 2 * PART, 3 * PART)}
    ${slice(`slice current ${current.id}`, CURRENT_START, CURRENT_START + CURRENT_SPAN)}
    ${DIVIDER_ANGLES.map(divider)}
    ${progressLine(vm)}
  </g>`;
}

function neighborText(
  season: Neighbor,
  position: 'previous' | 'next',
  angleDeg: number
): SVGTemplateResult {
  const anchor = polar(NEIGHBOR_RADIUS, angleDeg);
  return svg`<g class=${`text neighbor ${position}`}>
    ${icon(season.icon, anchor.x, anchor.y + NEIGHBOR_OFFSET.iconTop, NEIGHBOR_ICON_SIZE)}
    ${line('name', anchor.x, anchor.y + NEIGHBOR_OFFSET.name, season.name)}
    ${
      season.range !== undefined
        ? line('range', anchor.x, anchor.y + NEIGHBOR_OFFSET.range, season.range)
        : nothing
    }
  </g>`;
}

function currentText(vm: WheelViewModel): SVGTemplateResult {
  const { current } = vm;
  const x = CENTER.x;
  const percent =
    vm.showPercent && current.percent !== undefined
      ? line('percent', x, CURRENT_TEXT_Y.percent, current.percent)
      : nothing;
  const dates =
    current.start !== undefined && current.end !== undefined
      ? svg`${line('start', x, CURRENT_TEXT_Y.start, current.start)}
          ${line('until', x, CURRENT_TEXT_Y.until, current.until)}
          ${line('end', x, CURRENT_TEXT_Y.end, current.end)}`
      : nothing;

  return svg`<g class="text current">
    ${icon(current.icon, x, CURRENT_ICON.top, CURRENT_ICON.size)}
    ${line('name', x, CURRENT_TEXT_Y.name, current.name)}
    ${percent}
    ${dates}
  </g>`;
}

/**
 * Draws the season wheel from a fully prepared view model (konzept.md section 6, step 2).
 * Pure: no Home Assistant access, no text formatting, no inline styles (appendix D); every colour,
 * opacity and font size comes from the card stylesheet via classes and CSS custom properties.
 */
export function renderWheel(vm: WheelViewModel): TemplateResult {
  return html`<svg
    class="wheel"
    viewBox=${`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}
    preserveAspectRatio="xMidYMid meet"
    role="img"
    aria-label=${vm.label}
  >
    ${fadeDefs()} ${disc(vm)} ${neighborText(vm.previous, 'previous', -NEIGHBOR_ANGLE)}
    ${neighborText(vm.next, 'next', NEIGHBOR_ANGLE)} ${currentText(vm)}
  </svg>`;
}
