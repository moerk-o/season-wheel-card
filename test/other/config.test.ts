import { normalizeConfig } from '../../src/data/config';
import { DEFAULT_COLORS, DEFAULT_ICONS } from '../../src/types';

const ENTITY = 'sensor.four_seasons_astronomical_current_season';

describe('normalizeConfig', () => {
  test('minimal config gets all switches on and complete default colors and icons', () => {
    const config = normalizeConfig({ type: 'custom:season-wheel-card', entity: ENTITY });
    expect(config).toEqual({
      type: 'custom:season-wheel-card',
      entity: ENTITY,
      show_progress: true,
      show_percent: true,
      show_sentence: true,
      colors: { ...DEFAULT_COLORS },
      icons: { ...DEFAULT_ICONS },
      progress: undefined,
      seasons: {},
      card_mod: undefined,
    });
  });

  test('missing type falls back to the card type', () => {
    expect(normalizeConfig({ entity: ENTITY }).type).toBe('custom:season-wheel-card');
  });

  test('explicit false switches are kept independently of each other', () => {
    const config = normalizeConfig({
      entity: ENTITY,
      show_progress: false,
      show_percent: true,
      show_sentence: false,
    });
    expect(config.show_progress).toBe(false);
    expect(config.show_percent).toBe(true);
    expect(config.show_sentence).toBe(false);
  });

  test('non-boolean switch values fall back to true', () => {
    const config = normalizeConfig({ entity: ENTITY, show_percent: 'no' });
    expect(config.show_percent).toBe(true);
  });

  test('color and icon overrides replace only the given seasons', () => {
    const config = normalizeConfig({
      entity: ENTITY,
      colors: { winter: '#74b9ff' },
      icons: { spring: 'mdi:sprout' },
    });
    expect(config.colors).toEqual({ ...DEFAULT_COLORS, winter: '#74b9ff' });
    expect(config.icons).toEqual({ ...DEFAULT_ICONS, spring: 'mdi:sprout' });
  });

  test('empty, non-string and unknown season keys in overrides are ignored', () => {
    const config = normalizeConfig({
      entity: ENTITY,
      colors: { spring: '', summer: 42, monsoon: '#000000' },
    });
    expect(config.colors).toEqual({ ...DEFAULT_COLORS });
  });

  test('overrides that are not a map are ignored', () => {
    expect(normalizeConfig({ entity: ENTITY, colors: ['#000000'] }).colors).toEqual({
      ...DEFAULT_COLORS,
    });
    expect(normalizeConfig({ entity: ENTITY, icons: 'mdi:leaf' }).icons).toEqual({
      ...DEFAULT_ICONS,
    });
  });

  test('normalization does not mutate the default maps', () => {
    normalizeConfig({ entity: ENTITY, colors: { autumn: '#000000' } });
    expect(DEFAULT_COLORS.autumn).toBe('#ff9f43');
  });

  test('valid progress and season sources are kept with the same content', () => {
    const progress = { entity: 'sensor.progress', attribute: 'value' };
    const seasons = {
      spring: {
        next_start: { entity: 'sensor.fruehlingsanfang' },
        last_start: { entity: 'sensor.fruehlingsanfang', attribute: 'letzter_beginn' },
      },
    };
    const cardMod = { style: 'ha-card { background: none; }' };
    const config = normalizeConfig({ entity: ENTITY, progress, seasons, card_mod: cardMod });
    expect(config.progress).toEqual(progress);
    expect(config.seasons).toEqual(seasons);
    expect(config.card_mod).toBe(cardMod);
  });

  test('a source keeps only entity and attribute and drops unknown keys', () => {
    const config = normalizeConfig({
      entity: ENTITY,
      progress: { entity: 'sensor.progress', extra: true },
    });
    expect(config.progress).toEqual({ entity: 'sensor.progress' });
    expect(Object.keys(config.progress ?? {})).toEqual(['entity']);
  });

  test('normalization does not keep references to the raw sources', () => {
    const progress = { entity: 'sensor.progress' };
    const seasons = { spring: { next_start: { entity: 'sensor.a' } } };
    const config = normalizeConfig({ entity: ENTITY, progress, seasons });
    expect(config.progress).not.toBe(progress);
    expect(config.seasons.spring?.next_start).not.toBe(seasons.spring.next_start);
  });

  test.each([
    ['a string', 'sensor.progress'],
    ['null', null],
    ['an array', [{ entity: 'sensor.progress' }]],
    ['an object without entity', { attribute: 'value' }],
    ['an empty entity', { entity: '' }],
    ['a non-string entity', { entity: 42 }],
    ['a non-string attribute', { entity: 'sensor.progress', attribute: 5 }],
  ])('a progress source that is %s is dropped', (_label, progress) => {
    expect(normalizeConfig({ entity: ENTITY, progress }).progress).toBeUndefined();
  });

  test('an empty attribute string is kept as given', () => {
    expect(
      normalizeConfig({ entity: ENTITY, progress: { entity: 'sensor.p', attribute: '' } }).progress
    ).toEqual({ entity: 'sensor.p', attribute: '' });
  });

  test.each([[undefined], [null], ['spring'], [[{ spring: {} }]]])(
    'seasons given as %p become an empty map',
    (seasons) => {
      expect(normalizeConfig({ entity: ENTITY, seasons }).seasons).toEqual({});
    }
  );

  test('seasons keep only known season keys with an object value', () => {
    const config = normalizeConfig({
      entity: ENTITY,
      seasons: {
        monsoon: { next_start: { entity: 'sensor.rain' } },
        spring: 'sensor.spring',
        summer: null,
        autumn: [{ next_start: { entity: 'sensor.autumn' } }],
        winter: {},
      },
    });
    expect(config.seasons).toEqual({ winter: {} });
  });

  test('inside a season only valid next_start and last_start sources are kept', () => {
    const config = normalizeConfig({
      entity: ENTITY,
      seasons: {
        spring: { next_start: { entity: 'sensor.spring' }, last_start: 'sensor.spring' },
        summer: {
          next_start: { entity: '' },
          last_start: { entity: 'sensor.summer', attribute: 'x' },
        },
        autumn: { start: { entity: 'sensor.autumn' } },
      },
    });
    expect(config.seasons).toEqual({
      spring: { next_start: { entity: 'sensor.spring' } },
      summer: { last_start: { entity: 'sensor.summer', attribute: 'x' } },
      autumn: {},
    });
  });

  test('an empty entity string is accepted so the card picker stub config works', () => {
    expect(normalizeConfig({ entity: '' }).entity).toBe('');
  });

  test('missing entity throws a readable error', () => {
    expect(() => normalizeConfig({ type: 'custom:season-wheel-card' })).toThrow(
      "Season Wheel Card: the option 'entity' is required"
    );
  });

  test('non-string entity throws the same error', () => {
    expect(() => normalizeConfig({ entity: 5 })).toThrow("the option 'entity' is required");
  });

  test.each([[undefined], [null], ['custom:season-wheel-card'], [[]]])(
    'non-object configuration %p throws',
    (raw) => {
      expect(() => normalizeConfig(raw)).toThrow(
        'Season Wheel Card: the configuration must be an object'
      );
    }
  );
});
