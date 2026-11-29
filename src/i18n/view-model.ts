import type { NormalizedConfig } from '../data/config.js';
import type { HomeAssistant } from '../hass-types.js';
import type { SeasonSlot, SentenceViewModel, WheelData, WheelViewModel } from '../types.js';
import { formatDate, formatDayMonth, formatPercent } from './format.js';
import { format, pickLocale, t, type Locale } from './translations.js';

interface Period {
  start: Date;
  end: Date;
}

/** Both dates or nothing: a half-known period is not shown at all. */
function periodOf(slot: SeasonSlot): Period | undefined {
  return slot.start && slot.end ? { start: slot.start, end: slot.end } : undefined;
}

function seasonName(slot: SeasonSlot, locale: Locale): string {
  return slot.name || t(locale, `season.${slot.id}`);
}

function neighbour(
  slot: SeasonSlot,
  locale: Locale,
  hass: HomeAssistant
): WheelViewModel['previous'] {
  const period = periodOf(slot);
  return {
    id: slot.id,
    icon: slot.icon,
    name: seasonName(slot, locale),
    range: period
      ? format(t(locale, 'range'), {
          start: formatDayMonth(period.start, hass),
          end: formatDayMonth(period.end, hass),
        })
      : undefined,
  };
}

export function buildViewModel(
  data: WheelData,
  config: NormalizedConfig,
  hass: HomeAssistant
): WheelViewModel {
  const locale = pickLocale(hass);
  const { current, progress } = data;
  const period = periodOf(current);
  return {
    current: {
      id: current.id,
      icon: current.icon,
      name: seasonName(current, locale),
      percent: progress === undefined ? undefined : formatPercent(progress, hass),
      start: period ? formatDate(period.start, hass) : undefined,
      until: t(locale, 'until'),
      end: period ? formatDate(period.end, hass) : undefined,
    },
    previous: neighbour(data.previous, locale, hass),
    next: neighbour(data.next, locale, hass),
    hidden: { id: data.hidden.id },
    progress: progress === undefined ? undefined : progress / 100,
    showProgress: config.show_progress,
    showPercent: config.show_percent,
  };
}

/** Wheel data whose current season has a known period; only then is there a sentence (step 3). */
export type DatedWheelData = WheelData & { current: SeasonSlot & Period };

export function hasCurrentPeriod(data: WheelData): data is DatedWheelData {
  return periodOf(data.current) !== undefined;
}

export function buildSentence(data: DatedWheelData, hass: HomeAssistant): SentenceViewModel {
  const locale = pickLocale(hass);
  return {
    main: format(t(locale, 'sentence.main'), {
      season: seasonName(data.current, locale),
      start: formatDate(data.current.start, hass),
      end: formatDate(data.current.end, hass),
    }),
    next: t(locale, `sentence.next.${data.next.id}`),
  };
}
