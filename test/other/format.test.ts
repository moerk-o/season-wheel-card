import { formatDate, formatDayMonth, formatPercent } from '../../src/i18n/format';
import type { HomeAssistant } from '../../src/hass-types';

/** Local midnight, like the data layer produces. */
const AUTUMN_START = new Date(2026, 8, 23);

function hassWith(language: string, dateFormat?: string, timeFormat?: string): HomeAssistant {
  return {
    states: {},
    language,
    locale: { language, date_format: dateFormat, time_format: timeFormat },
  };
}

describe('formatDate and formatDayMonth', () => {
  test.each([
    ['de', undefined, '23.09.2026', '23.09.'],
    ['de', 'language', '23.09.2026', '23.09.'],
    ['en-US', undefined, '09/23/2026', '09/23'],
    ['en-US', 'language', '09/23/2026', '09/23'],
    ['en', 'language', '09/23/2026', '09/23'],
    ['en-GB', 'language', '23/09/2026', '23/09'],
    ['de', 'DMY', '23.09.2026', '23.09.'],
    ['de', 'MDY', '09.23.2026', '09.23.'],
    ['de', 'YMD', '2026.09.23', '09.23.'],
    ['en-US', 'DMY', '23/09/2026', '23/09'],
    ['en-US', 'MDY', '09/23/2026', '09/23'],
    ['en-US', 'YMD', '2026/09/23', '09/23'],
    ['en-GB', 'MDY', '09/23/2026', '09/23'],
    ['de', 'something-new', '23.09.2026', '23.09.'],
  ])('%s with date_format %s gives %s and %s', (language, dateFormat, withYear, withoutYear) => {
    const hass = hassWith(language, dateFormat);
    expect(formatDate(AUTUMN_START, hass)).toBe(withYear);
    expect(formatDayMonth(AUTUMN_START, hass)).toBe(withoutYear);
  });

  test.each([
    ['en', '24', 'language', '23/09/2026', '23/09'],
    ['en', '24', undefined, '23/09/2026', '23/09'],
    ['en', '24', 'MDY', '09/23/2026', '09/23'],
    ['en', '12', 'language', '09/23/2026', '09/23'],
    ['en', 'language', 'language', '09/23/2026', '09/23'],
    ['en', undefined, 'language', '09/23/2026', '09/23'],
    ['en-US', '24', 'language', '09/23/2026', '09/23'],
    ['de', '24', 'language', '23.09.2026', '23.09.'],
  ])(
    '%s with time_format %s and date_format %s gives %s and %s',
    (language, timeFormat, dateFormat, withYear, withoutYear) => {
      const hass = hassWith(language, dateFormat, timeFormat);
      expect(formatDate(AUTUMN_START, hass)).toBe(withYear);
      expect(formatDayMonth(AUTUMN_START, hass)).toBe(withoutYear);
    }
  );

  test('the 24-hour rule needs the locale object, the legacy language field alone stays US', () => {
    const hass: HomeAssistant = { states: {}, language: 'en' };
    expect(formatDate(AUTUMN_START, hass)).toBe('09/23/2026');
  });

  test('pads single-digit day and month', () => {
    const hass = hassWith('de', 'language');
    expect(formatDate(new Date(2027, 2, 5), hass)).toBe('05.03.2027');
    expect(formatDayMonth(new Date(2027, 2, 5), hass)).toBe('05.03.');
  });

  test('system uses the browser default locale instead of the HA language', () => {
    const hass = hassWith('xx-not-used', 'system');
    const year = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;
    const noYear = { day: '2-digit', month: '2-digit' } as const;
    expect(formatDate(AUTUMN_START, hass)).toBe(
      new Intl.DateTimeFormat(undefined, year).format(AUTUMN_START)
    );
    expect(formatDayMonth(AUTUMN_START, hass)).toBe(
      new Intl.DateTimeFormat(undefined, noYear).format(AUTUMN_START)
    );
  });

  test('falls back to the legacy language field when locale is missing', () => {
    const hass: HomeAssistant = { states: {}, language: 'de' };
    expect(formatDate(AUTUMN_START, hass)).toBe('23.09.2026');
    expect(formatDayMonth(AUTUMN_START, hass)).toBe('23.09.');
  });

  test('falls back to english without any language information', () => {
    const hass: HomeAssistant = { states: {} };
    expect(formatDate(AUTUMN_START, hass)).toBe('09/23/2026');
    expect(formatDayMonth(AUTUMN_START, hass)).toBe('09/23');
  });
});

describe('formatPercent', () => {
  test.each([
    ['de', 75, '75\u00a0%'],
    ['de', 75.3, '75\u00a0%'],
    ['de', 99.6, '100\u00a0%'],
    ['de', 0, '0\u00a0%'],
    ['en', 75, '75%'],
    ['en', 75.3, '75%'],
    ['en', 99.6, '100%'],
    ['en', 100, '100%'],
  ])('%s formats %d as "%s"', (language, progress, expected) => {
    expect(formatPercent(progress, hassWith(language))).toBe(expected);
  });

  test('german output separates number and sign with a non-breaking space', () => {
    const text = formatPercent(75, hassWith('de'));
    expect(text).toContain('\u00a0');
    expect(text).not.toContain(' ');
  });

  test('percent keeps the plain HA language, the 24-hour rule applies to dates only', () => {
    expect(formatPercent(75.3, hassWith('en', 'language', '24'))).toBe('75%');
  });

  test('falls back to english without any language information', () => {
    expect(formatPercent(50, { states: {} })).toBe('50%');
  });
});
