import { pickLocale, t } from '../../src/i18n/translations';
import { HomeAssistantMock } from '../helpers';

describe('pickLocale', () => {
  test.each([
    ['de', 'de'],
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

describe('t', () => {
  test('is not implemented yet and throws', () => {
    expect(() => t('de', 'until')).toThrow('not implemented');
  });
});
