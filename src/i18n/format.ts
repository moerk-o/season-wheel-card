import type { HomeAssistant } from '../hass-types.js';

type DateField = 'day' | 'month' | 'year';

// Field orders of the explicit Home Assistant date formats; the separators come from the language.
const FIELD_ORDERS: ReadonlyMap<string | undefined, readonly DateField[]> = new Map([
  ['DMY', ['day', 'month', 'year']],
  ['MDY', ['month', 'day', 'year']],
  ['YMD', ['year', 'month', 'day']],
]);

// HA uses 'numeric'; the binding mockup and the developer want 2-digit day and month (23.09.2026).
const DAY_MONTH: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' };
const DAY_MONTH_YEAR: Intl.DateTimeFormatOptions = { ...DAY_MONTH, year: 'numeric' };

function languageTag(hass: HomeAssistant): string {
  return hass.locale?.language ?? hass.language ?? 'en';
}

/** Like the HA frontend: plain English with a 24-hour clock is formatted the British way. */
function dateLanguageTag(hass: HomeAssistant): string {
  const tag = languageTag(hass);
  return tag === 'en' && hass.locale?.time_format === '24' ? 'en-GB' : tag;
}

function formatNumericDate(date: Date, hass: HomeAssistant, withYear: boolean): string {
  const dateFormat = hass.locale?.date_format;
  const options = withYear ? DAY_MONTH_YEAR : DAY_MONTH;
  if (dateFormat === 'system') {
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }
  const formatter = new Intl.DateTimeFormat(dateLanguageTag(hass), options);
  const order = FIELD_ORDERS.get(dateFormat);
  if (order === undefined) {
    // 'language', undefined and any value this card does not know: the language's own order.
    return formatter.format(date);
  }
  // Same as HA's formatDateNumeric: the language's first separator between the fields, and its
  // trailing literal (German "23.09.") kept at the end.
  const parts = formatter.formatToParts(date);
  const literalValues = (list: Intl.DateTimeFormatPart[]): string[] =>
    list.filter((part) => part.type === 'literal').map((part) => part.value);
  const separator = literalValues(parts).slice(0, 1).join('');
  const trailing = literalValues(parts.slice(-1)).join('');
  const values = new Map(parts.map((part) => [part.type, part.value]));
  return (
    order
      .filter((field) => withYear || field !== 'year')
      .map((field) => values.get(field))
      .join(separator) + trailing
  );
}

/** Numeric date with year in the user's Home Assistant date format, e.g. `23.09.2026`. */
export function formatDate(date: Date, hass: HomeAssistant): string {
  return formatNumericDate(date, hass, true);
}

/** Numeric date without year in the user's Home Assistant date format, e.g. `23.09.`. */
export function formatDayMonth(date: Date, hass: HomeAssistant): string {
  return formatNumericDate(date, hass, false);
}

/** `progress` is 0..100; the result is a whole percent in the user's language, e.g. `75 %`. */
export function formatPercent(progress: number, hass: HomeAssistant): string {
  return new Intl.NumberFormat(languageTag(hass), {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(progress / 100);
}
