import type { HassEntityState, HomeAssistant } from '../hass-types.js';
import {
  SEASON_ORDER,
  type EntitySource,
  type SeasonId,
  type SeasonSlot,
  type WheelData,
} from '../types.js';
import type { NormalizedConfig } from './config.js';
import { parseDate } from './dates.js';
import { discoverSeasonSensors } from './discovery.js';

export type ResolveResult =
  | { ok: true; data: WheelData }
  | {
      ok: false;
      reason: 'entity_missing' | 'entity_unavailable' | 'invalid_state';
      entity: string;
    };

interface SeasonDates {
  nextStart?: Date;
  lastStart?: Date;
}

function isSeasonId(value: string): value is SeasonId {
  return (SEASON_ORDER as readonly string[]).includes(value);
}

/** Reads the state, or one attribute, of an entity; undefined when there is no such entity. */
function readSource(hass: HomeAssistant, source: EntitySource | undefined): unknown {
  if (!source) {
    return undefined;
  }
  const stateObj = hass.states[source.entity];
  if (!stateObj) {
    return undefined;
  }
  return source.attribute === undefined ? stateObj.state : stateObj.attributes[source.attribute];
}

function seasonName(hass: HomeAssistant, stateObj: HassEntityState, id: SeasonId): string {
  if (typeof hass.formatEntityState !== 'function') {
    return '';
  }
  // HA translates a state by translation key plus state value, so a copy carrying another season
  // id yields that season's localized name.
  const name = hass.formatEntityState(
    stateObj.state === id ? stateObj : { ...stateObj, state: id }
  );
  // Without a translation HA hands back the raw state unchanged; a translation differs at least in
  // capitalisation. The i18n layer fills an empty name with its own text, and uses its own text
  // instead of this name when the card has no translation for the user's language.
  return typeof name === 'string' && name !== id ? name : '';
}

function resolveDates(
  config: NormalizedConfig,
  hass: HomeAssistant
): Record<SeasonId, SeasonDates> {
  const discovered = discoverSeasonSensors(hass, config.entity);
  const result = {} as Record<SeasonId, SeasonDates>;
  for (const id of SEASON_ORDER) {
    const explicit = config.seasons[id];
    const sensor = discovered[id];
    const nextSource = explicit?.next_start ?? (sensor ? { entity: sensor } : undefined);
    const lastSource =
      explicit?.last_start ?? (sensor ? { entity: sensor, attribute: 'last_start' } : undefined);
    result[id] = {
      nextStart: parseDate(readSource(hass, nextSource)),
      lastStart: parseDate(readSource(hass, lastSource)),
    };
  }
  return result;
}

function parsePercent(value: unknown): number | undefined {
  const number =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;
  return Number.isFinite(number) ? clampPercent(number) : undefined;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function resolveProgress(
  config: NormalizedConfig,
  hass: HomeAssistant,
  stateObj: HassEntityState,
  current: SeasonSlot,
  now: Date
): number | undefined {
  const raw = config.progress
    ? readSource(hass, config.progress)
    : stateObj.attributes.season_progress;
  const progress = parsePercent(raw);
  if (progress !== undefined) {
    return progress;
  }
  const { start, end } = current;
  if (!start || !end || end.getTime() <= start.getTime()) {
    return undefined;
  }
  return clampPercent(
    ((now.getTime() - start.getTime()) / (end.getTime() - start.getTime())) * 100
  );
}

/** Builds the wheel data from the card configuration and the Home Assistant frontend object. */
export function resolveWheelData(
  config: NormalizedConfig,
  hass: HomeAssistant,
  now: Date = new Date()
): ResolveResult {
  const entity = config.entity;
  const stateObj = hass.states[entity];
  if (!stateObj) {
    return { ok: false, reason: 'entity_missing', entity };
  }
  if (stateObj.state === 'unavailable' || stateObj.state === 'unknown') {
    return { ok: false, reason: 'entity_unavailable', entity };
  }
  const currentId = stateObj.state;
  if (!isSeasonId(currentId)) {
    return { ok: false, reason: 'invalid_state', entity };
  }

  const index = SEASON_ORDER.indexOf(currentId);
  const seasonAt = (offset: number): SeasonId =>
    SEASON_ORDER[(index + offset) % SEASON_ORDER.length] as SeasonId;
  const slot = (id: SeasonId, start?: Date, end?: Date): SeasonSlot => ({
    id,
    name: seasonName(hass, stateObj, id),
    icon: config.icons[id],
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
  });

  const previousId = seasonAt(3);
  const nextId = seasonAt(1);
  const hiddenId = seasonAt(2);
  const dates = resolveDates(config, hass);
  const current = slot(currentId, dates[currentId].lastStart, dates[nextId].nextStart);

  const data: WheelData = {
    current,
    previous: slot(previousId, dates[previousId].lastStart, dates[currentId].lastStart),
    next: slot(nextId, dates[nextId].nextStart, dates[hiddenId].nextStart),
    hidden: slot(hiddenId),
  };
  const progress = resolveProgress(config, hass, stateObj, current, now);
  if (progress !== undefined) {
    data.progress = progress;
  }
  return { ok: true, data };
}
