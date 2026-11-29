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

  test('keeps the milliseconds of a number', () => {
    expect(parseDate(1797886199123)?.getMilliseconds()).toBe(123);
  });

  test('rejects a number beyond the range of a Date', () => {
    expect(parseDate(9e15)).toBeUndefined();
  });

  test('reads a space between date and time like the T form (input_datetime)', () => {
    expect(parseDate('2026-12-21 20:49:59')).toEqual(new Date(2026, 11, 21, 20, 49, 59));
    expect(parseDate('2026-12-21 20:49:59+00:00')).toEqual(
      new Date(Date.UTC(2026, 11, 21, 20, 49, 59))
    );
  });

  test.each([
    '2026',
    '5',
    'Dec 21',
    'December 21, 2026',
    '21.12.2026',
    '2026-12-21x',
    '12/21/2026',
  ])('rejects %p, which does not start with an ISO day', (value) => {
    expect(parseDate(value)).toBeUndefined();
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
