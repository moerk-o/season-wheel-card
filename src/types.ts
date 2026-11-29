export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASON_ORDER: readonly SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

export const DEFAULT_ICONS: Readonly<Record<SeasonId, string>> = {
  spring: 'mdi:flower',
  summer: 'mdi:white-balance-sunny',
  autumn: 'mdi:leaf',
  winter: 'mdi:snowflake',
};

export const DEFAULT_COLORS: Readonly<Record<SeasonId, string>> = {
  spring: '#4cd137',
  summer: '#fbc531',
  autumn: '#ff9f43',
  winter: '#54a0ff',
};

/** One season as it sits on the wheel. Dates are undefined when the source does not provide them. */
export interface SeasonSlot {
  id: SeasonId;
  name: string;
  icon: string;
  start?: Date;
  end?: Date;
}

/** Everything the wheel needs, already resolved from Home Assistant. */
export interface WheelData {
  current: SeasonSlot;
  previous: SeasonSlot;
  next: SeasonSlot;
  hidden: SeasonSlot;
  /** 0..100, undefined when unknown */
  progress?: number;
}

/** Text already formatted for display; the renderer never formats dates itself. */
export interface WheelViewModel {
  current: {
    id: SeasonId;
    icon: string;
    name: string;
    percent?: string;
    start?: string;
    until: string;
    end?: string;
  };
  previous: { id: SeasonId; icon: string; name: string; range?: string };
  next: { id: SeasonId; icon: string; name: string; range?: string };
  hidden: { id: SeasonId };
  /** 0..1 fraction used for the progress line on the rim, undefined = no progress line */
  progress?: number;
  /** Accessible name of the wheel graphic */
  label: string;
  showProgress: boolean;
  showPercent: boolean;
}

export interface SentenceViewModel {
  main: string;
  next: string;
}

/** User-facing YAML configuration (konzept.md appendix C). */
export interface EntitySource {
  entity: string;
  attribute?: string;
}

export interface SeasonSources {
  next_start?: EntitySource;
  last_start?: EntitySource;
}

export interface SeasonWheelCardConfig {
  type: string;
  entity: string;
  show_progress?: boolean;
  show_percent?: boolean;
  show_sentence?: boolean;
  colors?: Partial<Record<SeasonId, string>>;
  icons?: Partial<Record<SeasonId, string>>;
  progress?: EntitySource;
  seasons?: Partial<Record<SeasonId, SeasonSources>>;
  card_mod?: unknown;
}
