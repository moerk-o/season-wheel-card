import type { HomeAssistant } from '../hass-types.js';

export type Locale = 'de' | 'en';

const EN = {
  'season.spring': 'Spring',
  'season.summer': 'Summer',
  'season.autumn': 'Autumn',
  'season.winter': 'Winter',
  until: 'until',
  range: '{start} to {end}',
  'sentence.main': 'It is {season}, from {start} to {end}.',
  'sentence.main_no_dates': 'It is {season}.',
  'sentence.next.spring': 'Next comes spring.',
  'sentence.next.summer': 'Next comes summer.',
  'sentence.next.autumn': 'Next comes autumn.',
  'sentence.next.winter': 'Next comes winter.',
} as const;

export type TranslationKey = keyof typeof EN;

// German needs the article in "Danach kommt der Winter.", so the dictionary carries the whole
// phrase per season instead of composing it from the season name.
const DE: Record<TranslationKey, string> = {
  'season.spring': 'Frühling',
  'season.summer': 'Sommer',
  'season.autumn': 'Herbst',
  'season.winter': 'Winter',
  until: 'bis',
  range: '{start} bis {end}',
  'sentence.main': 'Es ist {season}, vom {start} bis {end}.',
  'sentence.main_no_dates': 'Es ist {season}.',
  'sentence.next.spring': 'Danach kommt der Frühling.',
  'sentence.next.summer': 'Danach kommt der Sommer.',
  'sentence.next.autumn': 'Danach kommt der Herbst.',
  'sentence.next.winter': 'Danach kommt der Winter.',
};

export const TRANSLATION_KEYS = Object.keys(EN) as TranslationKey[];

// Maps instead of plain objects, so that keys like "constructor" do not hit the prototype.
const TABLES: Readonly<Record<Locale, ReadonlyMap<string, string>>> = {
  de: new Map(Object.entries(DE)),
  en: new Map(Object.entries(EN)),
};

export function pickLocale(hass: HomeAssistant): Locale {
  const language = hass.locale?.language ?? hass.language ?? '';
  return language.toLowerCase().startsWith('de') ? 'de' : 'en';
}

/** Unknown keys come back unchanged, so a missing entry shows up on the card instead of hiding. */
export function t(locale: Locale, key: string): string {
  return TABLES[locale].get(key) ?? key;
}

/** Replaces `{name}` placeholders; a placeholder without a value stays visible. */
export function format(template: string, params: Readonly<Record<string, string>>): string {
  const values = new Map(Object.entries(params));
  return template.replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => values.get(name) ?? placeholder
  );
}
