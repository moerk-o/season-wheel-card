import type { NormalizedConfig } from '../data/config.js';
import type { HomeAssistant } from '../hass-types.js';
import type { SeasonSlot, SentenceViewModel, WheelData, WheelViewModel } from '../types.js';
import { formatDate, formatDayMonth, formatPercent } from './format.js';
import { setupLocalize, supportsUserLanguage, type LocalizeFunc } from './localize.js';

interface Period {
  start: Date;
  end: Date;
}

/** Both dates or nothing: a half-known period is not shown at all. */
function periodOf(slot: SeasonSlot): Period | undefined {
  return slot.start && slot.end ? { start: slot.start, end: slot.end } : undefined;
}

/**
 * Home Assistant's name only when the card speaks the user's language; otherwise the card falls
 * back to English for everything, so a French "Automne" never stands inside English text.
 */
function seasonName(slot: SeasonSlot, localize: LocalizeFunc, useHaNames: boolean): string {
  return (useHaNames && slot.name) || localize(`season.${slot.id}`);
}

function neighbour(
  slot: SeasonSlot,
  localize: LocalizeFunc,
  useHaNames: boolean,
  hass: HomeAssistant
): WheelViewModel['previous'] {
  const period = periodOf(slot);
  return {
    id: slot.id,
    icon: slot.icon,
    name: seasonName(slot, localize, useHaNames),
    range: period
      ? localize('range', {
          start: formatDayMonth(period.start, hass),
          end: formatDayMonth(period.end, hass),
        })
      : undefined,
  };
}

/** One whole sentence per season (no season name put into a template), as HA's rules require. */
function mainSentence(
  id: SeasonSlot['id'],
  period: Period,
  localize: LocalizeFunc,
  hass: HomeAssistant
): string {
  return localize(`sentence.current.${id}`, {
    start: formatDate(period.start, hass),
    end: formatDate(period.end, hass),
  });
}

export function buildViewModel(
  data: WheelData,
  config: NormalizedConfig,
  hass: HomeAssistant
): WheelViewModel {
  const localize = setupLocalize(hass);
  const useHaNames = supportsUserLanguage(hass);
  const { current, progress } = data;
  const period = periodOf(current);
  const name = seasonName(current, localize, useHaNames);
  const percent = progress === undefined ? undefined : formatPercent(progress, hass);
  return {
    current: {
      id: current.id,
      icon: current.icon,
      name,
      percent,
      start: period ? formatDate(period.start, hass) : undefined,
      until: localize('until'),
      end: period ? formatDate(period.end, hass) : undefined,
    },
    previous: neighbour(data.previous, localize, useHaNames, hass),
    next: neighbour(data.next, localize, useHaNames, hass),
    hidden: { id: data.hidden.id },
    progress: progress === undefined ? undefined : progress / 100,
    // The sentence says it all; without a period the name and, when known, the percent remain.
    label: period
      ? mainSentence(current.id, period, localize, hass)
      : [name, percent].filter((part) => part !== undefined).join(', '),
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
  const localize = setupLocalize(hass);
  return {
    main: mainSentence(data.current.id, data.current, localize, hass),
    next: localize(`sentence.next.${data.next.id}`),
  };
}
