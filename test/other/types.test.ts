import { DEFAULT_COLORS, DEFAULT_ICONS, SEASON_ORDER } from '../../src/types';

describe('season constants', () => {
  test('season order runs spring, summer, autumn, winter', () => {
    expect(SEASON_ORDER).toEqual(['spring', 'summer', 'autumn', 'winter']);
  });

  test('default icons are the SolsticeHub MDI icons for every season', () => {
    expect(DEFAULT_ICONS).toEqual({
      spring: 'mdi:flower',
      summer: 'mdi:white-balance-sunny',
      autumn: 'mdi:leaf',
      winter: 'mdi:snowflake',
    });
  });

  test('default colors are the mockup colors for every season', () => {
    expect(DEFAULT_COLORS).toEqual({
      spring: '#4cd137',
      summer: '#fbc531',
      autumn: '#ff9f43',
      winter: '#54a0ff',
    });
  });
});
