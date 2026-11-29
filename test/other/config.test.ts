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

  test('progress, seasons and card_mod are passed through unchanged', () => {
    const progress = { entity: 'sensor.progress', attribute: 'value' };
    const seasons = {
      spring: {
        next_start: { entity: 'sensor.fruehlingsanfang' },
        last_start: { entity: 'sensor.fruehlingsanfang', attribute: 'letzter_beginn' },
      },
    };
    const cardMod = { style: 'ha-card { background: none; }' };
    const config = normalizeConfig({ entity: ENTITY, progress, seasons, card_mod: cardMod });
    expect(config.progress).toBe(progress);
    expect(config.seasons).toBe(seasons);
    expect(config.card_mod).toBe(cardMod);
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
