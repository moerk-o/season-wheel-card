import {
  format,
  pickLocale,
  t,
  TRANSLATION_KEYS,
  type TranslationKey,
} from '../../src/i18n/translations';
import { HomeAssistantMock } from '../helpers';

describe('pickLocale', () => {
  test.each([
    ['de', 'de'],
    ['de-CH', 'de'],
    ['de-AT', 'de'],
    ['DE-ch', 'de'],
    ['en', 'en'],
    ['en-GB', 'en'],
    ['fr', 'en'],
  ])('locale language %s selects %s', (language, expected) => {
    const { hass } = new HomeAssistantMock(language);
    expect(pickLocale(hass)).toBe(expected);
  });

  test('locale language wins over the legacy language field', () => {
    expect(pickLocale({ states: {}, language: 'en', locale: { language: 'de' } })).toBe('de');
  });

  test('legacy language field is used when locale is missing', () => {
    expect(pickLocale({ states: {}, language: 'de' })).toBe('de');
  });

  test('no language information falls back to english', () => {
    expect(pickLocale({ states: {} })).toBe('en');
  });
});

/** Every dictionary entry with its exact text; `same` marks words both languages share. */
const EXPECTED: ReadonlyArray<[TranslationKey, string, string, boolean]> = [
  ['season.spring', 'Frühling', 'Spring', false],
  ['season.summer', 'Sommer', 'Summer', false],
  ['season.autumn', 'Herbst', 'Autumn', false],
  ['season.winter', 'Winter', 'Winter', true],
  ['until', 'bis', 'until', false],
  ['range', '{start} bis {end}', '{start} to {end}', false],
  [
    'sentence.main',
    'Es ist {season}, vom {start} bis {end}.',
    'It is {season}, from {start} to {end}.',
    false,
  ],
  ['sentence.main_no_dates', 'Es ist {season}.', 'It is {season}.', false],
  ['sentence.next.spring', 'Danach kommt der Frühling.', 'Next comes spring.', false],
  ['sentence.next.summer', 'Danach kommt der Sommer.', 'Next comes summer.', false],
  ['sentence.next.autumn', 'Danach kommt der Herbst.', 'Next comes autumn.', false],
  ['sentence.next.winter', 'Danach kommt der Winter.', 'Next comes winter.', false],
];

describe('t', () => {
  test('the expected table covers exactly the dictionary keys', () => {
    expect([...TRANSLATION_KEYS].sort()).toEqual(EXPECTED.map(([key]) => key).sort());
  });

  // A text equal to its key looks exactly like a missing entry, so only the english word "until"
  // (whose key is the word itself) may do that.
  test('no text equals its key except english "until"', () => {
    const equalToKey = EXPECTED.flatMap(([key, de, en]) => [
      ...(de === key ? [`de:${key}`] : []),
      ...(en === key ? [`en:${key}`] : []),
    ]);
    expect(equalToKey).toEqual(['en:until']);
  });

  test.each(EXPECTED)('%s is "%s" in german and "%s" in english', (key, de, en, same) => {
    expect(t('de', key)).toBe(de);
    expect(t('en', key)).toBe(en);
    if (same) {
      expect(t('de', key)).toBe(t('en', key));
    } else {
      expect(t('de', key)).not.toBe(t('en', key));
    }
  });

  test.each([
    ['de', 'season.unknown'],
    ['en', 'season.unknown'],
    ['de', ''],
    ['en', 'constructor'],
    ['de', 'toString'],
  ] as const)('unknown key in %s comes back unchanged: "%s"', (locale, key) => {
    expect(t(locale, key)).toBe(key);
  });
});

describe('format', () => {
  test('replaces every placeholder with its value', () => {
    expect(format('{start} bis {end}', { start: '21.06.', end: '23.09.' })).toBe(
      '21.06. bis 23.09.'
    );
  });

  test('replaces a placeholder that occurs twice', () => {
    expect(format('{a}-{a}', { a: 'x' })).toBe('x-x');
  });

  test('leaves a placeholder without a value visible', () => {
    expect(format('{start} bis {end}', { start: '21.06.' })).toBe('21.06. bis {end}');
  });

  test('does not take values from the object prototype', () => {
    expect(format('{constructor} {toString}', {})).toBe('{constructor} {toString}');
  });

  test('ignores unused params and keeps text without placeholders', () => {
    expect(format('Es ist Herbst.', { season: 'Winter' })).toBe('Es ist Herbst.');
  });

  test('accepts an empty value', () => {
    expect(format('[{x}]', { x: '' })).toBe('[]');
  });
});
