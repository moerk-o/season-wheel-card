/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FALLBACK_LANGUAGE,
  SUPPORTED_LANGUAGES,
  TRANSLATION_KEYS,
  format,
  lookup,
  resolveLanguage,
  setupLocalize,
  supportsUserLanguage,
  type TranslationKey,
  type TranslationTables,
} from '../../src/i18n/localize';
import type { HomeAssistant } from '../../src/hass-types';
import { HomeAssistantMock } from '../helpers';

const TRANSLATIONS_DIR = join(__dirname, '../../src/translations');

/** Every `*.json` file in src/translations, read from disk so that a new file is checked too. */
const FILES: ReadonlyArray<[string, unknown]> = readdirSync(TRANSLATIONS_DIR)
  .filter((name) => name.endsWith('.json'))
  .map((name) => [
    name.replace(/\.json$/, ''),
    JSON.parse(readFileSync(join(TRANSLATIONS_DIR, name), 'utf8')) as unknown,
  ]);

/** Dotted key → value of every leaf; a leaf that is not a string is kept as it is. */
function leaves(tree: unknown, prefix = ''): Map<string, unknown> {
  const result = new Map<string, unknown>();
  for (const [key, value] of Object.entries(tree as Record<string, unknown>)) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      leaves(value, `${prefix}${key}.`).forEach((leaf, path) => result.set(path, leaf));
    } else {
      result.set(prefix + key, value);
    }
  }
  return result;
}

function placeholders(text: unknown): string[] {
  return [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1] as string).sort();
}

const EN_LEAVES = leaves(FILES.find(([tag]) => tag === 'en')?.[1]);

describe('translation files', () => {
  test('there is an en.json and every file is imported by the localize module', () => {
    expect(FILES.map(([tag]) => tag)).toContain('en');
    expect([...SUPPORTED_LANGUAGES].sort()).toEqual(FILES.map(([tag]) => tag).sort());
    expect(SUPPORTED_LANGUAGES[0]).toBe(FALLBACK_LANGUAGE);
  });

  test('TRANSLATION_KEYS are exactly the leaves of en.json', () => {
    expect([...TRANSLATION_KEYS].sort()).toEqual([...EN_LEAVES.keys()].sort());
  });

  describe.each(FILES)('%s.json', (_tag, tree) => {
    const fileLeaves = leaves(tree);

    test('has exactly the keys of en.json', () => {
      const missing = [...EN_LEAVES.keys()].filter((key) => !fileLeaves.has(key));
      const extra = [...fileLeaves.keys()].filter((key) => !EN_LEAVES.has(key));
      expect({ missing, extra }).toEqual({ missing: [], extra: [] });
    });

    test('has a non-empty string for every key', () => {
      const bad = [...fileLeaves].filter(
        ([, value]) => typeof value !== 'string' || value.trim() === ''
      );
      expect(bad).toEqual([]);
    });

    test('has the same placeholders per key as en.json', () => {
      const differing = [...EN_LEAVES].filter(
        ([key, value]) =>
          JSON.stringify(placeholders(fileLeaves.get(key))) !== JSON.stringify(placeholders(value))
      );
      expect(differing.map(([key]) => key)).toEqual([]);
    });
  });
});

function hassIn(language: string): HomeAssistant {
  return new HomeAssistantMock(language).hass;
}

describe('resolveLanguage', () => {
  test.each([
    ['de', 'de'],
    ['de-CH', 'de'],
    ['de-AT', 'de'],
    ['DE', 'de'],
    ['DE-ch', 'de'],
    ['nl', 'nl'],
    ['nl-BE', 'nl'],
    ['en', 'en'],
    ['en-GB', 'en'],
    ['fr', 'en'],
    ['pt_BR', 'en'],
    ['', 'en'],
  ])('locale language "%s" selects %s', (language, expected) => {
    expect(resolveLanguage(hassIn(language))).toBe(expected);
  });

  test('locale language wins over the legacy language field', () => {
    expect(resolveLanguage({ states: {}, language: 'en', locale: { language: 'nl' } })).toBe('nl');
  });

  test('legacy language field is used when locale is missing', () => {
    expect(resolveLanguage({ states: {}, language: 'de' })).toBe('de');
    expect(resolveLanguage({ states: {}, language: 'nl-BE' })).toBe('nl');
  });

  test('no language information, or no hass at all, falls back to english', () => {
    expect(resolveLanguage({ states: {} })).toBe('en');
    expect(resolveLanguage(undefined)).toBe('en');
  });
});

describe('supportsUserLanguage', () => {
  test.each([
    ['de', true],
    ['de-CH', true],
    ['nl-BE', true],
    ['en', true],
    ['en-GB', true],
    ['fr', false],
    ['pt_BR', false],
    ['', false],
  ])('user language "%s": %p', (language, expected) => {
    expect(supportsUserLanguage(hassIn(language))).toBe(expected);
  });

  test('without any language information the user is taken as english', () => {
    expect(supportsUserLanguage({ states: {} })).toBe(true);
    expect(supportsUserLanguage(undefined)).toBe(true);
  });
});

/** Every key with its exact text in English, German and Dutch. */
const EXPECTED: ReadonlyArray<[TranslationKey, string, string, string]> = [
  ['season.spring', 'Spring', 'Frühling', 'Lente'],
  ['season.summer', 'Summer', 'Sommer', 'Zomer'],
  ['season.autumn', 'Autumn', 'Herbst', 'Herfst'],
  ['season.winter', 'Winter', 'Winter', 'Winter'],
  ['until', 'until', 'bis', 'tot'],
  ['range', '{start} to {end}', '{start} bis {end}', '{start} tot {end}'],
  [
    'sentence.current.spring',
    'It is spring, from {start} to {end}.',
    'Es ist Frühling, vom {start} bis {end}.',
    'Het is lente, van {start} tot {end}.',
  ],
  [
    'sentence.current.summer',
    'It is summer, from {start} to {end}.',
    'Es ist Sommer, vom {start} bis {end}.',
    'Het is zomer, van {start} tot {end}.',
  ],
  [
    'sentence.current.autumn',
    'It is autumn, from {start} to {end}.',
    'Es ist Herbst, vom {start} bis {end}.',
    'Het is herfst, van {start} tot {end}.',
  ],
  [
    'sentence.current.winter',
    'It is winter, from {start} to {end}.',
    'Es ist Winter, vom {start} bis {end}.',
    'Het is winter, van {start} tot {end}.',
  ],
  [
    'sentence.next.spring',
    'Next comes spring.',
    'Danach kommt der Frühling.',
    'Daarna komt de lente.',
  ],
  [
    'sentence.next.summer',
    'Next comes summer.',
    'Danach kommt der Sommer.',
    'Daarna komt de zomer.',
  ],
  [
    'sentence.next.autumn',
    'Next comes autumn.',
    'Danach kommt der Herbst.',
    'Daarna komt de herfst.',
  ],
  [
    'sentence.next.winter',
    'Next comes winter.',
    'Danach kommt der Winter.',
    'Daarna komt de winter.',
  ],
  [
    'warning.entity_not_found',
    'Entity not available: {entity}',
    'Entität nicht verfügbar: {entity}',
    'Entiteit niet beschikbaar: {entity}',
  ],
  [
    'warning.entity_unavailable',
    '{entity} is currently unavailable',
    '{entity} ist zurzeit nicht verfügbar',
    '{entity} is momenteel niet beschikbaar',
  ],
  [
    'warning.invalid_state',
    '{entity} has no season state (spring, summer, autumn, winter)',
    '{entity} hat keinen Jahreszeiten-Zustand (spring, summer, autumn, winter)',
    '{entity} heeft geen seizoenstoestand (spring, summer, autumn, winter)',
  ],
  [
    'hint.select_entity',
    'Select an entity that holds the current season.',
    'Bitte eine Entität mit der aktuellen Jahreszeit auswählen.',
    'Kies een entiteit met het huidige seizoen.',
  ],
  ['editor.entity', 'Season entity', 'Jahreszeit-Entität', 'Seizoensentiteit'],
  [
    'editor.entity_helper',
    'Sensor whose state is spring, summer, autumn or winter (SolsticeHub: Current season)',
    'Sensor mit dem Zustand spring, summer, autumn oder winter (SolsticeHub: Aktuelle Jahreszeit)',
    'Sensor met de toestand spring, summer, autumn of winter (SolsticeHub: Huidig seizoen)',
  ],
  [
    'editor.show_progress',
    'Show progress as fill',
    'Fortschritt als Füllung anzeigen',
    'Voortgang als vulling tonen',
  ],
  ['editor.show_percent', 'Show percentage', 'Prozentzahl anzeigen', 'Percentage tonen'],
  [
    'editor.show_sentence',
    'Show sentence below the wheel',
    'Satz unter dem Kreis anzeigen',
    'Zin onder het wiel tonen',
  ],
  ['editor.color_spring', 'Spring colour', 'Farbe Frühling', 'Kleur lente'],
  ['editor.color_summer', 'Summer colour', 'Farbe Sommer', 'Kleur zomer'],
  ['editor.color_autumn', 'Autumn colour', 'Farbe Herbst', 'Kleur herfst'],
  ['editor.color_winter', 'Winter colour', 'Farbe Winter', 'Kleur winter'],
  [
    'editor.yaml_only',
    'Custom sources for progress and dates (progress, seasons) and the icons (icons) can only be set in YAML.',
    'Eigene Quellen für Fortschritt und Termine (progress, seasons) und die Symbole (icons) lassen sich nur im YAML einstellen.',
    'Eigen bronnen voor voortgang en data (progress, seasons) en de pictogrammen (icons) kunnen alleen in YAML worden ingesteld.',
  ],
];

describe('setupLocalize', () => {
  test('the expected table covers exactly the keys of en.json', () => {
    expect(EXPECTED.map(([key]) => key).sort()).toEqual([...TRANSLATION_KEYS].sort());
  });

  // A text equal to its key looks exactly like a missing entry, so only the english word "until"
  // (whose key is the word itself) may do that.
  test('no text equals its key except english "until"', () => {
    const equalToKey = EXPECTED.flatMap(([key, en, de, nl]) =>
      [
        ['en', en],
        ['de', de],
        ['nl', nl],
      ].flatMap(([tag, text]) => (text === key ? [`${tag}:${key}`] : []))
    );
    expect(equalToKey).toEqual(['en:until']);
  });

  test.each(EXPECTED)('%s is "%s" / "%s" / "%s" in en / de / nl', (key, en, de, nl) => {
    expect(setupLocalize(hassIn('en'))(key)).toBe(en);
    expect(setupLocalize(hassIn('de'))(key)).toBe(de);
    expect(setupLocalize(hassIn('nl'))(key)).toBe(nl);
  });

  test('an unsupported language gets the english texts', () => {
    expect(setupLocalize(hassIn('fr'))('season.autumn')).toBe('Autumn');
  });

  test('without hass the texts are english', () => {
    expect(setupLocalize(undefined)('until')).toBe('until');
  });

  test('substitutes the values into the placeholders', () => {
    const localize = setupLocalize(hassIn('nl'));
    expect(localize('range', { start: '21-06', end: '23-09' })).toBe('21-06 tot 23-09');
    expect(localize('warning.entity_unavailable', { entity: 'sensor.x' })).toBe(
      'sensor.x is momenteel niet beschikbaar'
    );
  });

  test('a placeholder without a value stays visible', () => {
    expect(setupLocalize(hassIn('de'))('range', { start: '21.06.' })).toBe('21.06. bis {end}');
    expect(setupLocalize(hassIn('en'))('range')).toBe('{start} to {end}');
  });

  test.each(['season.unknown', '', 'constructor', 'toString', 'season'])(
    'an unknown key comes back unchanged: "%s"',
    (key) => {
      expect(setupLocalize(hassIn('de'))(key as TranslationKey)).toBe(key);
    }
  );
});

describe('lookup', () => {
  const TABLES: TranslationTables = new Map([
    [
      'en',
      new Map([
        ['a', 'A en'],
        ['b', 'B en'],
        ['c', 'C en'],
        ['e', ''],
      ]),
    ],
    [
      'xx',
      new Map([
        ['a', 'A xx'],
        ['b', ''],
        ['e', ''],
      ]),
    ],
  ]);

  test('takes the text of the language', () => {
    expect(lookup(TABLES, 'xx', 'a')).toBe('A xx');
  });

  test('falls back to english for an empty or missing text', () => {
    expect(lookup(TABLES, 'xx', 'b')).toBe('B en');
    expect(lookup(TABLES, 'xx', 'c')).toBe('C en');
  });

  test('falls back to the key when english has no text either', () => {
    expect(lookup(TABLES, 'xx', 'e')).toBe('e');
    expect(lookup(TABLES, 'xx', 'd')).toBe('d');
  });

  test('a language without a table uses english', () => {
    expect(lookup(TABLES, 'yy', 'a')).toBe('A en');
  });

  test('without an english table the key comes back', () => {
    expect(lookup(new Map([['xx', new Map([['a', 'A xx']])]]), 'xx', 'b')).toBe('b');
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

  test('without values every placeholder stays', () => {
    expect(format('{start} bis {end}')).toBe('{start} bis {end}');
  });

  test('does not take values from the object prototype', () => {
    expect(format('{constructor} {toString}', {})).toBe('{constructor} {toString}');
  });

  test('ignores unused values and keeps text without placeholders', () => {
    expect(format('Es ist Herbst.', { season: 'Winter' })).toBe('Es ist Herbst.');
  });

  test('accepts an empty value', () => {
    expect(format('[{x}]', { x: '' })).toBe('[]');
  });
});
