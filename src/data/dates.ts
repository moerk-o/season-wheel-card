const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Date.parse accepts far more than ISO ("2026", "5", "Dec 21"); only an ISO day may follow. */
const ISO_DAY_FIRST = /^\d{4}-\d{2}-\d{2}(?:$|[T ])/;

const NO_VALUE = new Set(['', 'unavailable', 'unknown']);

/**
 * Turns a sensor state or attribute into an instant. Accepts ISO timestamps (with or without
 * offset, `T` or a space between date and time), plain `YYYY-MM-DD` dates and epoch milliseconds;
 * anything else yields undefined.
 */
export function parseDate(value: unknown): Date | undefined {
  if (typeof value === 'number') {
    // Covers NaN and the infinities as well as numbers beyond the range of a Date.
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const text = value.trim();
  if (NO_VALUE.has(text)) {
    return undefined;
  }
  const plain = PLAIN_DATE.exec(text);
  if (plain) {
    // A plain date names a calendar day where the user lives, so it starts at local midnight;
    // Date.parse would read it as UTC midnight and shift the day west of Greenwich.
    const year = Number(plain[1]);
    const month = Number(plain[2]) - 1;
    const day = Number(plain[3]);
    const date = new Date(year, month, day);
    // new Date rolls 2026-02-30 over into March; such a day does not exist and is rejected.
    return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
      ? date
      : undefined;
  }
  if (!ISO_DAY_FIRST.test(text)) {
    return undefined;
  }
  // input_datetime states use a space between date and time; WebKit's Date.parse rejects that.
  const time = Date.parse(text.replace(' ', 'T'));
  return Number.isNaN(time) ? undefined : new Date(time);
}
