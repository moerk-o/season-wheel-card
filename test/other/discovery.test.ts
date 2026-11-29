import { discoverSeasonSensors, SEASON_SENSOR_KEYS } from '../../src/data/discovery';
import type { HomeAssistant } from '../../src/hass-types';
import { addSolsticeHubCalendar, HomeAssistantMock } from '../helpers';

describe('discoverSeasonSensors', () => {
  test('finds all four date sensors on the device of a SolsticeHub season sensor', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);

    expect(discoverSeasonSensors(mock.hass, calendar.currentSeason)).toEqual({
      spring: 'sensor.four_seasons_astronomical_spring_equinox',
      summer: 'sensor.four_seasons_astronomical_summer_solstice',
      autumn: 'sensor.four_seasons_astronomical_autumn_equinox',
      winter: 'sensor.four_seasons_astronomical_winter_solstice',
    });
  });

  test('maps each season to the SolsticeHub translation key of its start sensor', () => {
    expect(SEASON_SENSOR_KEYS).toEqual({
      spring: 'spring_equinox',
      summer: 'summer_solstice',
      autumn: 'autumn_equinox',
      winter: 'winter_solstice',
    });
  });

  test('ignores the sensors of a second SolsticeHub calendar on another device', () => {
    const mock = new HomeAssistantMock();
    const meteorological = addSolsticeHubCalendar(mock, { prefix: 'four_seasons_meteorological' });
    const astronomical = addSolsticeHubCalendar(mock);

    expect(discoverSeasonSensors(mock.hass, astronomical.currentSeason)).toEqual({
      spring: astronomical.spring,
      summer: astronomical.summer,
      autumn: astronomical.autumn,
      winter: astronomical.winter,
    });
    expect(discoverSeasonSensors(mock.hass, meteorological.currentSeason).spring).toBe(
      meteorological.spring
    );
  });

  test('ignores an entity of another platform on the same device even with a matching key', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);
    delete mock.hass.entities[calendar.spring];
    mock.addRegistryEntry('sensor.other_spring', {
      device_id: calendar.deviceId,
      platform: 'template',
      translation_key: 'spring_equinox',
    });

    expect(discoverSeasonSensors(mock.hass, calendar.currentSeason).spring).toBeUndefined();
  });

  test('ignores entities on the device whose translation key is not a date sensor', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);
    mock.addRegistryEntry('sensor.four_seasons_astronomical_next_season_change', {
      device_id: calendar.deviceId,
      platform: 'solsticehub',
      translation_key: 'next_season_change',
    });

    expect(Object.keys(discoverSeasonSensors(mock.hass, calendar.currentSeason))).toEqual([
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
  });

  test('finds nothing when the configured entity belongs to another platform', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);
    mock.addRegistryEntry(calendar.currentSeason, {
      device_id: calendar.deviceId,
      platform: 'template',
      translation_key: 'current_season',
    });

    expect(discoverSeasonSensors(mock.hass, calendar.currentSeason)).toEqual({});
  });

  test('finds nothing when the configured entity has no device', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);
    mock.addRegistryEntry(calendar.currentSeason, {
      platform: 'solsticehub',
      translation_key: 'current_season',
    });

    expect(discoverSeasonSensors(mock.hass, calendar.currentSeason)).toEqual({});
  });

  test('finds nothing when the configured entity has no registry entry', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);
    delete mock.hass.entities[calendar.currentSeason];

    expect(discoverSeasonSensors(mock.hass, calendar.currentSeason)).toEqual({});
  });

  test('finds nothing when the frontend has no entity registry', () => {
    const mock = new HomeAssistantMock();
    const calendar = addSolsticeHubCalendar(mock);
    const hass: HomeAssistant = { ...mock.hass };
    delete hass.entities;

    expect(discoverSeasonSensors(hass, calendar.currentSeason)).toEqual({});
  });
});
