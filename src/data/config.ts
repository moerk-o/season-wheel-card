import {
  DEFAULT_COLORS,
  DEFAULT_ICONS,
  SEASON_ORDER,
  type EntitySource,
  type SeasonId,
  type SeasonSources,
  type SeasonWheelCardConfig,
} from '../types.js';

/** Card configuration with every option resolved; colors and icons are complete for all seasons. */
export interface NormalizedConfig {
  type: string;
  entity: string;
  show_progress: boolean;
  show_percent: boolean;
  show_sentence: boolean;
  colors: Record<SeasonId, string>;
  icons: Record<SeasonId, string>;
  /** undefined = read the attribute `season_progress` of `entity` */
  progress?: EntitySource;
  /** Only the overridden seasons; everything else is discovered from the SolsticeHub device. */
  seasons: Partial<Record<SeasonId, SeasonSources>>;
  card_mod?: unknown;
}

const CARD_TYPE = 'custom:season-wheel-card';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function mergeSeasonMap(
  defaults: Readonly<Record<SeasonId, string>>,
  overrides: unknown
): Record<SeasonId, string> {
  const result: Record<SeasonId, string> = { ...defaults };
  if (isRecord(overrides)) {
    for (const id of SEASON_ORDER) {
      const value = overrides[id];
      if (typeof value === 'string' && value !== '') {
        result[id] = value;
      }
    }
  }
  return result;
}

/** A source is kept only when it can be read: a non-empty entity id, optionally an attribute name. */
function entitySource(value: unknown): EntitySource | undefined {
  if (!isRecord(value) || typeof value.entity !== 'string' || value.entity === '') {
    return undefined;
  }
  if (value.attribute === undefined) {
    return { entity: value.entity };
  }
  return typeof value.attribute === 'string'
    ? { entity: value.entity, attribute: value.attribute }
    : undefined;
}

function seasonSources(value: unknown): Partial<Record<SeasonId, SeasonSources>> {
  const result: Partial<Record<SeasonId, SeasonSources>> = {};
  if (!isRecord(value)) {
    return result;
  }
  for (const id of SEASON_ORDER) {
    const season = value[id];
    if (!isRecord(season)) {
      continue;
    }
    const sources: SeasonSources = {};
    const nextStart = entitySource(season.next_start);
    const lastStart = entitySource(season.last_start);
    if (nextStart) {
      sources.next_start = nextStart;
    }
    if (lastStart) {
      sources.last_start = lastStart;
    }
    result[id] = sources;
  }
  return result;
}

export function normalizeConfig(raw: unknown): NormalizedConfig {
  if (!isRecord(raw)) {
    throw new Error('Season Wheel Card: the configuration must be an object');
  }
  // An empty string is accepted so that the stub config from the card picker can be shown and
  // edited; the card then reports the missing entity instead of failing setConfig.
  if (typeof raw.entity !== 'string') {
    throw new Error("Season Wheel Card: the option 'entity' is required");
  }
  const config = raw as Partial<SeasonWheelCardConfig>;
  return {
    type: typeof config.type === 'string' ? config.type : CARD_TYPE,
    entity: raw.entity,
    show_progress: flag(config.show_progress, true),
    show_percent: flag(config.show_percent, true),
    show_sentence: flag(config.show_sentence, true),
    colors: mergeSeasonMap(DEFAULT_COLORS, config.colors),
    icons: mergeSeasonMap(DEFAULT_ICONS, config.icons),
    progress: entitySource(config.progress),
    seasons: seasonSources(config.seasons),
    card_mod: config.card_mod,
  };
}
