import { resolveWheelData } from '../../src/data/resolve';
import type { HassEntityState, HomeAssistant } from '../../src/hass-types';
import type { SeasonId, WheelData } from '../../src/types';
import {
  addSolsticeHubCalendar,
  HomeAssistantMock,
  makeConfig,
  type SolsticeHubCalendarOptions,
  type SolsticeHubDates,
} from '../helpers';

const NOW = new Date('2026-11-29T12:00:00Z');

const GERMAN_NAMES: Record<SeasonId, string> = {
  spring: 'Frühling',
  summer: 'Sommer',
  autumn: 'Herbst',
  winter: 'Winter',
};

const utc = (iso: string): Date => new Date(iso);

function setup(options: SolsticeHubCalendarOptions = {}): {
  mock: HomeAssistantMock;
  hass: HomeAssistant;
  entity: string;
} {
  const mock = new HomeAssistantMock('de');
  const calendar = addSolsticeHubCalendar(mock, options);
  return { mock, hass: mock.hass, entity: calendar.currentSeason };
}

function translateLikeHa(hass: HomeAssistant): jest.Mock<string, [HassEntityState]> {
  const format = jest.fn(
    (stateObj: HassEntityState) => GERMAN_NAMES[stateObj.state as SeasonId] ?? stateObj.state
  );
  hass.formatEntityState = format;
  return format;
}

function resolveOk(
  config: ReturnType<typeof makeConfig>,
  hass: HomeAssistant,
  now: Date = NOW
): WheelData {
  const result = resolveWheelData(config, hass, now);
  if (!result.ok) {
    throw new Error(`expected data, got ${result.reason}`);
  }
  return result.data;
}

describe('resolveWheelData: SolsticeHub example of 29.11.2026', () => {
  test('resolves autumn with the exact periods of konzept.md appendix B', () => {
    const { hass, entity } = setup();
    translateLikeHa(hass);

    const data = resolveOk(makeConfig({ entity }), hass);

    expect(data).toEqual({
      current: {
        id: 'autumn',
        name: 'Herbst',
        icon: 'mdi:leaf',
        start: new Date(2026, 8, 23),
        end: utc('2026-12-21T20:49:59Z'),
      },
      previous: {
        id: 'summer',
        name: 'Sommer',
        icon: 'mdi:white-balance-sunny',
        start: new Date(2026, 5, 21),
        end: new Date(2026, 8, 23),
      },
      next: {
        id: 'winter',
        name: 'Winter',
        icon: 'mdi:snowflake',
        start: utc('2026-12-21T20:49:59Z'),
        end: utc('2027-03-20T20:24:32Z'),
      },
      hidden: { id: 'spring', name: 'Frühling', icon: 'mdi:flower' },
      progress: 75.3,
    });
  });

  test('gives the hidden slot no dates at all', () => {
    const { hass, entity } = setup();

    const { hidden } = resolveOk(makeConfig({ entity }), hass);

    expect(Object.keys(hidden).sort()).toEqual(['icon', 'id', 'name']);
  });

  test('does not mutate the hass object or any state object', () => {
    const { hass, entity } = setup();
    translateLikeHa(hass);
    const before = JSON.stringify({ states: hass.states, entities: hass.entities });

    resolveOk(makeConfig({ entity }), hass);

    expect(JSON.stringify({ states: hass.states, entities: hass.entities })).toBe(before);
  });
});

describe('resolveWheelData: errors', () => {
  test('reports entity_missing when the entity has no state', () => {
    const { hass } = setup();

    expect(resolveWheelData(makeConfig({ entity: 'sensor.nope' }), hass, NOW)).toEqual({
      ok: false,
      reason: 'entity_missing',
      entity: 'sensor.nope',
    });
  });

  test('reports entity_missing for the empty entity of the card picker stub', () => {
    const { hass } = setup();

    expect(resolveWheelData(makeConfig({ entity: '' }), hass, NOW)).toEqual({
      ok: false,
      reason: 'entity_missing',
      entity: '',
    });
  });

  test.each(['unavailable', 'unknown'])('reports entity_unavailable for the state %s', (state) => {
    const { hass, entity } = setup({ season: state });

    expect(resolveWheelData(makeConfig({ entity }), hass, NOW)).toEqual({
      ok: false,
      reason: 'entity_unavailable',
      entity,
    });
  });

  test.each(['monsoon', 'Autumn', 'AUTUMN', ' autumn', ''])(
    'reports invalid_state for the state %p',
    (state) => {
      const { hass, entity } = setup({ season: state });

      expect(resolveWheelData(makeConfig({ entity }), hass, NOW)).toEqual({
        ok: false,
        reason: 'invalid_state',
        entity,
      });
    }
  );
});

describe('resolveWheelData: slot rotation', () => {
  test.each<[SeasonId, SeasonId, SeasonId, SeasonId]>([
    ['spring', 'winter', 'summer', 'autumn'],
    ['summer', 'spring', 'autumn', 'winter'],
    ['autumn', 'summer', 'winter', 'spring'],
    ['winter', 'autumn', 'spring', 'summer'],
  ])(
    'with %s as current puts %s before, %s after and hides %s',
    (current, previous, next, hidden) => {
      const { hass, entity } = setup({ season: current });

      const data = resolveOk(makeConfig({ entity }), hass);

      expect([data.current.id, data.previous.id, data.next.id, data.hidden.id]).toEqual([
        current,
        previous,
        next,
        hidden,
      ]);
    }
  );

  // Distinct instants per season and field, so each mapping of appendix B is identifiable.
  const SYNTHETIC: Record<SeasonId, SolsticeHubDates> = {
    spring: { next: '2031-01-01T01:00:00Z', last: '2021-01-01T01:00:00Z' },
    summer: { next: '2032-02-02T02:00:00Z', last: '2022-02-02T02:00:00Z' },
    autumn: { next: '2033-03-03T03:00:00Z', last: '2023-03-03T03:00:00Z' },
    winter: { next: '2034-04-04T04:00:00Z', last: '2024-04-04T04:00:00Z' },
  };

  test.each<[SeasonId, SeasonId, SeasonId, SeasonId]>([
    ['spring', 'winter', 'summer', 'autumn'],
    ['summer', 'spring', 'autumn', 'winter'],
    ['autumn', 'summer', 'winter', 'spring'],
    ['winter', 'autumn', 'spring', 'summer'],
  ])('with %s as current maps the start dates per appendix B', (a, v, n, u) => {
    const { hass, entity } = setup({ season: a, dates: SYNTHETIC });

    const data = resolveOk(makeConfig({ entity }), hass);

    expect(data.current.start).toEqual(utc(SYNTHETIC[a].last));
    expect(data.current.end).toEqual(utc(SYNTHETIC[n].next));
    expect(data.previous.start).toEqual(utc(SYNTHETIC[v].last));
    expect(data.previous.end).toEqual(utc(SYNTHETIC[a].last));
    expect(data.next.start).toEqual(utc(SYNTHETIC[n].next));
    expect(data.next.end).toEqual(utc(SYNTHETIC[u].next));
  });
});

describe('resolveWheelData: names and icons', () => {
  test('formats the current season with the real state object', () => {
    const { hass, entity } = setup();
    const format = translateLikeHa(hass);

    resolveOk(makeConfig({ entity }), hass);

    const currentCall = format.mock.calls.find(([stateObj]) => stateObj.state === 'autumn');
    expect(currentCall?.[0]).toBe(hass.states[entity]);
  });

  test('formats the other seasons with a copy of the state object carrying their id', () => {
    const { hass, entity } = setup();
    const format = translateLikeHa(hass);
    const original = hass.states[entity] as HassEntityState;

    resolveOk(makeConfig({ entity }), hass);

    for (const id of ['summer', 'winter', 'spring']) {
      const call = format.mock.calls.find(([stateObj]) => stateObj.state === id);
      expect(call?.[0]).not.toBe(original);
      expect(call?.[0]).toEqual({ ...original, state: id });
    }
    expect(original.state).toBe('autumn');
  });

  test('leaves every name empty when hass has no formatEntityState', () => {
    const { hass, entity } = setup();
    delete hass.formatEntityState;

    const data = resolveOk(makeConfig({ entity }), hass);

    expect([data.current, data.previous, data.next, data.hidden].map((s) => s.name)).toEqual([
      '',
      '',
      '',
      '',
    ]);
  });

  test('leaves a name empty when HA returns the raw season id unchanged', () => {
    const { hass, entity } = setup();
    hass.formatEntityState = (stateObj: HassEntityState): string => stateObj.state;

    const data = resolveOk(makeConfig({ entity }), hass);

    expect([data.current, data.previous, data.next, data.hidden].map((s) => s.name)).toEqual([
      '',
      '',
      '',
      '',
    ]);
  });

  test('keeps translations that differ from the season id only in capitalisation', () => {
    const { hass, entity } = setup();
    hass.formatEntityState = (stateObj: HassEntityState): string =>
      stateObj.state.charAt(0).toUpperCase() + stateObj.state.slice(1);

    const data = resolveOk(makeConfig({ entity }), hass);

    expect([data.current, data.previous, data.next, data.hidden].map((s) => s.name)).toEqual([
      'Autumn',
      'Summer',
      'Winter',
      'Spring',
    ]);
  });

  test('leaves a name empty when HA returns an empty string or no string', () => {
    const { hass, entity } = setup();
    hass.formatEntityState = ((stateObj: HassEntityState) =>
      stateObj.state === 'autumn' ? '' : undefined) as unknown as (s: HassEntityState) => string;

    const data = resolveOk(makeConfig({ entity }), hass);

    expect(data.current.name).toBe('');
    expect(data.next.name).toBe('');
  });

  test('takes icons from the configuration and ignores the icon attribute of the entity', () => {
    const { hass, entity } = setup();
    (hass.states[entity] as HassEntityState).attributes.icon = 'mdi:custom-from-entity';

    const data = resolveOk(makeConfig({ entity, icons: { autumn: 'mdi:maple-leaf' } }), hass);

    expect(data.current.icon).toBe('mdi:maple-leaf');
    expect(data.previous.icon).toBe('mdi:white-balance-sunny');
  });
});

describe('resolveWheelData: explicit date sources', () => {
  function plainSeasonSensor(state = 'autumn'): { mock: HomeAssistantMock; hass: HomeAssistant } {
    const mock = new HomeAssistantMock('de');
    mock.addEntity('sensor.season', state);
    return { mock, hass: mock.hass };
  }

  test('reads next and last start from state and attribute of user sensors', () => {
    const { mock, hass } = plainSeasonSensor();
    mock.addEntity('sensor.sommeranfang', '2027-06-21T14:10:44+00:00', {
      letzter_beginn: '2026-06-21',
    });
    mock.addEntity('sensor.herbstanfang', '2027-09-23T06:01:30+00:00', {
      letzter_beginn: '2026-09-23',
    });
    mock.addEntity('sensor.winteranfang', '2026-12-21T20:49:59+00:00', {
      letzter_beginn: '2025-12-21',
    });
    mock.addEntity('sensor.fruehlingsanfang', '2027-03-20T20:24:32+00:00', {
      letzter_beginn: '2026-03-20',
    });
    const source = (entity: string): Record<string, unknown> => ({
      next_start: { entity },
      last_start: { entity, attribute: 'letzter_beginn' },
    });
    const config = makeConfig({
      entity: 'sensor.season',
      seasons: {
        spring: source('sensor.fruehlingsanfang'),
        summer: source('sensor.sommeranfang'),
        autumn: source('sensor.herbstanfang'),
        winter: source('sensor.winteranfang'),
      },
    });

    const data = resolveOk(config, hass);

    expect(data.current.start).toEqual(new Date(2026, 8, 23));
    expect(data.current.end).toEqual(utc('2026-12-21T20:49:59Z'));
    expect(data.previous.start).toEqual(new Date(2026, 5, 21));
    expect(data.previous.end).toEqual(new Date(2026, 8, 23));
    expect(data.next.start).toEqual(utc('2026-12-21T20:49:59Z'));
    expect(data.next.end).toEqual(utc('2027-03-20T20:24:32Z'));
  });

  test('overrides a single field and keeps discovering the other one', () => {
    const { mock, hass, entity } = setup();
    mock.addEntity('sensor.my_winter', '2026-12-22T00:00:00+00:00');

    const data = resolveOk(
      makeConfig({ entity, seasons: { winter: { next_start: { entity: 'sensor.my_winter' } } } }),
      hass
    );

    expect(data.current.end).toEqual(utc('2026-12-22T00:00:00Z'));
    expect(data.next.start).toEqual(utc('2026-12-22T00:00:00Z'));
    expect(data.current.start).toEqual(new Date(2026, 8, 23));
  });

  test('overrides a last start with an attribute while the next start stays discovered', () => {
    const { mock, hass, entity } = setup();
    mock.addEntity('sensor.my_autumn', 'ignored', { begun: '2026-09-22T12:00:00Z' });

    const data = resolveOk(
      makeConfig({
        entity,
        seasons: { autumn: { last_start: { entity: 'sensor.my_autumn', attribute: 'begun' } } },
      }),
      hass
    );

    expect(data.current.start).toEqual(utc('2026-09-22T12:00:00Z'));
    expect(data.previous.end).toEqual(utc('2026-09-22T12:00:00Z'));
    expect(data.next.end).toEqual(utc('2027-03-20T20:24:32Z'));
  });

  test('leaves the periods empty that need the source a season does not name', () => {
    const { mock, hass } = plainSeasonSensor();
    mock.addEntity('sensor.herbst', '2027-09-23T06:01:30+00:00', { last: '2026-09-23' });
    mock.addEntity('sensor.winter', '2026-12-21T20:49:59+00:00');

    const data = resolveOk(
      makeConfig({
        entity: 'sensor.season',
        seasons: {
          autumn: { last_start: { entity: 'sensor.herbst', attribute: 'last' } },
          winter: { next_start: { entity: 'sensor.winter' } },
        },
      }),
      hass
    );

    expect(data.current.start).toEqual(new Date(2026, 8, 23));
    expect(data.current.end).toEqual(utc('2026-12-21T20:49:59Z'));
    expect(data.previous.start).toBeUndefined();
    expect(data.previous.end).toEqual(new Date(2026, 8, 23));
    expect(data.next.start).toEqual(utc('2026-12-21T20:49:59Z'));
    expect(data.next.end).toBeUndefined();
  });

  test('does not fall back to discovery when an explicit source has no usable value', () => {
    const { mock, hass, entity } = setup();
    mock.addEntity('sensor.broken_winter', 'unavailable');

    const data = resolveOk(
      makeConfig({
        entity,
        seasons: {
          winter: {
            next_start: { entity: 'sensor.broken_winter' },
            last_start: { entity: 'sensor.does_not_exist' },
          },
        },
      }),
      hass
    );

    expect(data.current.end).toBeUndefined();
    expect(data.next.start).toBeUndefined();
  });

  test('drops malformed sources from YAML without throwing', () => {
    const { hass } = plainSeasonSensor();

    const data = resolveOk(
      makeConfig({
        entity: 'sensor.season',
        seasons: {
          autumn: { last_start: 'sensor.season', next_start: { entity: 42 } },
          winter: 'garbage',
        },
      }),
      hass
    );

    expect(data.current.start).toBeUndefined();
    expect(data.current.end).toBeUndefined();
  });
  test('keeps discovering a field whose configured source is malformed', () => {
    const { hass, entity } = setup();

    const data = resolveOk(
      makeConfig({ entity, seasons: { winter: { next_start: 'sensor.my_winter' } } }),
      hass
    );

    expect(data.current.end).toEqual(utc('2026-12-21T20:49:59Z'));
  });
});

describe('resolveWheelData: discovery', () => {
  test('finds no dates when the configured entity belongs to another platform', () => {
    const { mock, hass, entity } = setup();
    mock.addRegistryEntry(entity, { device_id: 'device_four_seasons_astronomical', platform: 'x' });

    const data = resolveOk(makeConfig({ entity }), hass);

    expect([data.current.start, data.current.end, data.previous.start, data.next.end]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(data.progress).toBe(75.3);
  });

  test('finds no dates but still resolves when the frontend has no entity registry', () => {
    const { hass, entity } = setup();
    delete hass.entities;

    const data = resolveOk(makeConfig({ entity }), hass);

    expect(data.current).toEqual({ id: 'autumn', name: '', icon: 'mdi:leaf' });
    expect(data.progress).toBe(75.3);
  });

  test('reads the dates of its own device, not of a second calendar', () => {
    const mock = new HomeAssistantMock('de');
    addSolsticeHubCalendar(mock, {
      prefix: 'four_seasons_meteorological',
      dates: {
        autumn: { next: '2027-09-01T00:00:00+00:00', last: '2026-09-01' },
        winter: { next: '2026-12-01T00:00:00+00:00', last: '2025-12-01' },
      },
    });
    const { currentSeason } = addSolsticeHubCalendar(mock);

    const data = resolveOk(makeConfig({ entity: currentSeason }), mock.hass);

    expect(data.current.start).toEqual(new Date(2026, 8, 23));
    expect(data.current.end).toEqual(utc('2026-12-21T20:49:59Z'));
  });

  test('leaves a field empty when a discovered sensor is unavailable or has no state', () => {
    const { hass, entity } = setup({
      dates: { winter: { next: 'unavailable', last: '2025-12-21' } },
    });
    delete hass.states['sensor.four_seasons_astronomical_autumn_equinox'];

    const data = resolveOk(makeConfig({ entity }), hass);

    expect(data.current.start).toBeUndefined();
    expect(data.current.end).toBeUndefined();
    expect(data.previous).toEqual({
      id: 'summer',
      name: '',
      icon: 'mdi:white-balance-sunny',
      start: new Date(2026, 5, 21),
    });
  });
});

describe('resolveWheelData: progress', () => {
  test.each<[unknown, number]>([
    [75.3, 75.3],
    ['75.3', 75.3],
    [' 42 ', 42],
    [0, 0],
    [100, 100],
    [-5, 0],
    [130, 100],
    ['250', 100],
  ])('reads season_progress %p as %p', (raw, expected) => {
    const { hass, entity } = setup({ progress: raw });

    expect(resolveOk(makeConfig({ entity }), hass).progress).toBe(expected);
  });

  test('reads progress from the state of an explicit source', () => {
    const { mock, hass, entity } = setup();
    mock.addEntity('sensor.my_progress', '12.5');

    const data = resolveOk(
      makeConfig({ entity, progress: { entity: 'sensor.my_progress' } }),
      hass
    );

    expect(data.progress).toBe(12.5);
  });

  test('reads progress from an attribute of an explicit source', () => {
    const { mock, hass, entity } = setup();
    mock.addEntity('sensor.my_progress', 'on', { percent: 33 });

    const data = resolveOk(
      makeConfig({ entity, progress: { entity: 'sensor.my_progress', attribute: 'percent' } }),
      hass
    );

    expect(data.progress).toBe(33);
  });

  // Autumn from 2026-09-23 to 2026-12-22, 90 days; 45 days in is exactly half.
  const PERIOD = {
    autumn: { next: '2027-09-23T00:00:00+00:00', last: '2026-09-23T00:00:00+00:00' },
    winter: { next: '2026-12-22T00:00:00+00:00', last: '2025-12-21T00:00:00+00:00' },
  };

  test.each<[unknown]>([[undefined], ['unknown'], ['abc'], [''], [null], [{}]])(
    'computes progress from start and end when season_progress is %p',
    (raw) => {
      const { hass, entity } = setup({ progress: raw, dates: PERIOD });

      const data = resolveOk(makeConfig({ entity }), hass, utc('2026-11-07T00:00:00Z'));

      expect(data.progress).toBe(50);
    }
  );

  test('computes progress when the explicit source does not resolve', () => {
    const { hass, entity } = setup({ dates: PERIOD });

    const data = resolveOk(
      makeConfig({ entity, progress: { entity: 'sensor.missing' } }),
      hass,
      utc('2026-11-07T00:00:00Z')
    );

    expect(data.progress).toBe(50);
  });

  test.each<[string, number]>([
    ['2026-09-01T00:00:00Z', 0],
    ['2026-09-23T00:00:00Z', 0],
    ['2026-12-22T00:00:00Z', 100],
    ['2027-01-15T00:00:00Z', 100],
  ])('clamps the computed progress at %s to %p', (now, expected) => {
    const { hass, entity } = setup({ progress: undefined, dates: PERIOD });

    expect(resolveOk(makeConfig({ entity }), hass, utc(now)).progress).toBe(expected);
  });

  test('leaves progress undefined when the end is not after the start', () => {
    const { hass, entity } = setup({
      progress: undefined,
      dates: {
        autumn: { next: '2027-09-23T00:00:00Z', last: '2026-12-22T00:00:00Z' },
        winter: { next: '2026-12-22T00:00:00Z', last: '2025-12-21T00:00:00Z' },
      },
    });

    expect(resolveOk(makeConfig({ entity }), hass).progress).toBeUndefined();
  });

  test.each([
    ['start', { autumn: { next: '2027-09-23T00:00:00Z', last: 'unknown' } }],
    ['end', { winter: { next: 'unknown', last: '2025-12-21' } }],
  ])('leaves progress undefined when the %s of the current season is unknown', (_field, dates) => {
    const { hass, entity } = setup({ progress: undefined, dates });

    const data = resolveOk(makeConfig({ entity }), hass);

    expect(data.progress).toBeUndefined();
    expect('progress' in data).toBe(false);
  });

  test('uses the current time when no instant is passed in', () => {
    jest.useFakeTimers().setSystemTime(utc('2026-11-07T00:00:00Z'));
    try {
      const { hass, entity } = setup({ progress: undefined, dates: PERIOD });

      const result = resolveWheelData(makeConfig({ entity }), hass);

      expect(result.ok && result.data.progress).toBe(50);
    } finally {
      jest.useRealTimers();
    }
  });
});
