import { parseDate } from '../../src/data/dates';

describe('parseDate', () => {
  test('reads an ISO timestamp with offset as that exact instant', () => {
    expect(parseDate('2027-03-20T20:24:32+00:00')).toEqual(
      new Date(Date.UTC(2027, 2, 20, 20, 24, 32))
    );
  });

  test('reads an ISO timestamp with a non-zero offset relative to UTC', () => {
    expect(parseDate('2026-12-21T21:49:59+01:00')).toEqual(
      new Date(Date.UTC(2026, 11, 21, 20, 49, 59))
    );
  });

  test('reads an ISO timestamp in Zulu notation', () => {
    expect(parseDate('2026-09-23T00:00:00Z')).toEqual(new Date(Date.UTC(2026, 8, 23)));
  });

  test('reads an ISO timestamp without offset as local time', () => {
    expect(parseDate('2026-12-21T20:49:59')).toEqual(new Date(2026, 11, 21, 20, 49, 59));
  });

  test('reads a plain date as local midnight of that day', () => {
    const date = parseDate('2026-03-20');
    expect(date).toEqual(new Date(2026, 2, 20));
    expect(date?.getHours()).toBe(0);
    expect(date?.getDate()).toBe(20);
  });

  test('ignores surrounding whitespace', () => {
    expect(parseDate('  2026-03-20 ')).toEqual(new Date(2026, 2, 20));
  });

  test.each(['2026-02-30', '2026-13-01', '2026-00-10', '2026-04-31'])(
    'rejects the plain date %s that does not exist in the calendar',
    (value) => {
      expect(parseDate(value)).toBeUndefined();
    }
  );

  test('reads a finite number as epoch milliseconds', () => {
    expect(parseDate(1797886199000)).toEqual(new Date(1797886199000));
  });

  test.each([NaN, Infinity, -Infinity])('rejects the non-finite number %p', (value) => {
    expect(parseDate(value)).toBeUndefined();
  });

  test.each(['unavailable', 'unknown', '', '   '])('treats the state %p as no date', (value) => {
    expect(parseDate(value)).toBeUndefined();
  });

  test.each(['not a date', '2026-03-20T25:00:00', 'yesterday'])(
    'rejects the unparseable text %p',
    (value) => {
      expect(parseDate(value)).toBeUndefined();
    }
  );

  test.each([undefined, null, true, {}, [], new Date(2026, 0, 1)])(
    'rejects the non-string, non-number value %p',
    (value) => {
      expect(parseDate(value)).toBeUndefined();
    }
  );
});
