import type { HomeAssistant } from '../hass-types.js';

export type Locale = 'de' | 'en';

export function pickLocale(hass: HomeAssistant): Locale {
  const language = hass.locale?.language ?? hass.language ?? '';
  return language.toLowerCase().startsWith('de') ? 'de' : 'en';
}

export function t(_locale: Locale, _key: string): string {
  throw new Error('not implemented');
}
