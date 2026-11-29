const PLAIN_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

const NO_VALUE = new Set(['', 'unavailable', 'unknown']);

/**
 * Turns a sensor state or attribute into an instant. Accepts ISO timestamps (with or without
 * offset), plain `YYYY-MM-DD` dates and epoch milliseconds; anything else yields undefined.
 */
export function parseDate(value: unknown): Date | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? new Date(value) : undefined;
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
  const time = Date.parse(text);
  return Number.isNaN(time) ? undefined : new Date(time);
}
