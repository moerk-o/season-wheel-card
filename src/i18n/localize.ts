import type { HomeAssistant } from '../hass-types.js';
import de from '../translations/de.json';
import en from '../translations/en.json';
import nl from '../translations/nl.json';

// One JSON file per language, nested objects addressed by dotted keys (`sentence.next.winter`).
// en.json is the source of truth; every other file has exactly its keys (checked by the tests).
// Strings carry plain `{name}` placeholders only, which is valid ICU message syntax, so a full
// message formatter is not needed until a translation needs plural or select.

interface TranslationTree {
  readonly [key: string]: string | TranslationTree;
}

/** Dotted paths to the string leaves of a translation tree, e.g. `'season.autumn'`. */
type LeafPaths<T> = {
  [K in keyof T & string]: T[K] extends string ? K : `${K}.${LeafPaths<T[K]>}`;
}[keyof T & string];

export type TranslationKey = LeafPaths<typeof en>;

export type LocalizeFunc = (
  key: TranslationKey,
  values?: Readonly<Record<string, string>>
) => string;

/** A table per language tag; Maps instead of objects so keys like `constructor` find nothing. */
export type TranslationTables = ReadonlyMap<string, ReadonlyMap<string, string>>;

export const FALLBACK_LANGUAGE = 'en';

const FILES: Readonly<Record<string, TranslationTree>> = { en, de, nl };

function flatten(tree: TranslationTree, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]): [string, string][] =>
    typeof value === 'string' ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`)
  );
}

/** Lower case with `-` as separator, so `pt_BR`, `pt-br` and `pt-BR` are the same tag. */
function normalizeTag(tag: string): string {
  return tag.toLowerCase().replace(/_/g, '-');
}

/** The language without region or script: `de-CH` → `de`. */
function baseLanguage(tag: string): string {
  return normalizeTag(tag).replace(/-.*$/, '');
}

const TABLES: TranslationTables = new Map(
  Object.entries(FILES).map(([tag, tree]) => [normalizeTag(tag), new Map(flatten(tree))])
);

/** Language tags of the translation files, `en` first. */
export const SUPPORTED_LANGUAGES: readonly string[] = Object.keys(FILES);

/** Every dotted key of en.json. */
export const TRANSLATION_KEYS = flatten(en).map(([key]) => key) as TranslationKey[];

function userLanguage(hass: HomeAssistant | undefined): string {
  return hass?.locale?.language ?? hass?.language ?? FALLBACK_LANGUAGE;
}

/**
 * The translation file for the Home Assistant user language: an exact tag first, then the base
 * language (`de-CH` → `de`), then English. The result is a normalized (lower-case) tag.
 */
export function resolveLanguage(hass: HomeAssistant | undefined): string {
  const tag = normalizeTag(userLanguage(hass));
  if (TABLES.has(tag)) {
    return tag;
  }
  const base = baseLanguage(tag);
  return TABLES.has(base) ? base : FALLBACK_LANGUAGE;
}

/**
 * True when the card has a translation for the user's language, i.e. `resolveLanguage` did not
 * fall back to English for a user of another language. Only then may texts that Home Assistant
 * translated (season names) stand next to the card's own texts without mixing two languages.
 */
export function supportsUserLanguage(hass: HomeAssistant | undefined): boolean {
  return baseLanguage(userLanguage(hass)) === baseLanguage(resolveLanguage(hass));
}

/** Replaces `{name}` placeholders; a placeholder without a value stays visible. */
export function format(template: string, values: Readonly<Record<string, string>> = {}): string {
  const map = new Map(Object.entries(values));
  return template.replace(
    /\{(\w+)\}/g,
    (placeholder, name: string) => map.get(name) ?? placeholder
  );
}

/**
 * The text for `key` in `language`; a missing or empty text falls back to English, then to the key
 * itself, so a missing entry shows up on the card instead of hiding.
 */
export function lookup(tables: TranslationTables, language: string, key: string): string {
  return tables.get(language)?.get(key) || tables.get(FALLBACK_LANGUAGE)?.get(key) || key;
}

/** A localize function for the user's language, like Home Assistant's own `localize`. */
export function setupLocalize(hass: HomeAssistant | undefined): LocalizeFunc {
  const language = resolveLanguage(hass);
  return (key, values) => format(lookup(TABLES, language, key), values);
}
