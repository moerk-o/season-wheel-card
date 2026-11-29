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
  'warning.entity_not_found': 'Entity not available: {entity}',
  'warning.entity_unavailable': '{entity} is currently unavailable',
  'warning.invalid_state': '{entity} has no season state (spring, summer, autumn, winter)',
  'hint.select_entity': 'Select an entity that holds the current season.',
  'editor.entity': 'Season entity',
  'editor.entity_helper':
    'Sensor whose state is spring, summer, autumn or winter (SolsticeHub: Current season)',
  'editor.show_progress': 'Show progress as fill',
  'editor.show_percent': 'Show percentage',
  'editor.show_sentence': 'Show sentence below the wheel',
  'editor.color_spring': 'Spring colour',
  'editor.color_summer': 'Summer colour',
  'editor.color_autumn': 'Autumn colour',
  'editor.color_winter': 'Winter colour',
  'editor.yaml_only':
    'Custom sources for progress and dates (progress, seasons) and the icons (icons) can only be set in YAML.',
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
  'warning.entity_not_found': 'Entität nicht verfügbar: {entity}',
  'warning.entity_unavailable': '{entity} ist zurzeit nicht verfügbar',
  'warning.invalid_state':
    '{entity} hat keinen Jahreszeiten-Zustand (spring, summer, autumn, winter)',
  'hint.select_entity': 'Bitte eine Entität mit der aktuellen Jahreszeit auswählen.',
  'editor.entity': 'Jahreszeit-Entität',
  'editor.entity_helper':
    'Sensor mit dem Zustand spring, summer, autumn oder winter (SolsticeHub: Aktuelle Jahreszeit)',
  'editor.show_progress': 'Fortschritt als Füllung anzeigen',
  'editor.show_percent': 'Prozentzahl anzeigen',
  'editor.show_sentence': 'Satz unter dem Kreis anzeigen',
  'editor.color_spring': 'Farbe Frühling',
  'editor.color_summer': 'Farbe Sommer',
  'editor.color_autumn': 'Farbe Herbst',
  'editor.color_winter': 'Farbe Winter',
  'editor.yaml_only':
    'Eigene Quellen für Fortschritt und Termine (progress, seasons) und die Symbole (icons) lassen sich nur im YAML einstellen.',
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
