import type { NormalizedConfig } from '../src/data/config';
import { normalizeConfig } from '../src/data/config';
import type { HassEntityRegistryEntry, HassEntityState, HomeAssistant } from '../src/hass-types';
import type { WheelData } from '../src/types';

/** Tag names of every custom element the card defines; removed from the DOM after each test. */
export const CARD_TAGS = ['season-wheel-card', 'season-wheel-card-editor'] as const;

export function removeCards(): void {
  for (const tagName of CARD_TAGS) {
    Array.from(document.body.getElementsByTagName(tagName)).forEach((elem) => elem.remove());
  }
}

/** What the tests need from a Lovelace card element. */
export interface LovelaceCardElement extends HTMLElement {
  setConfig(config: unknown): void;
  hass?: HomeAssistant;
  updateComplete: Promise<boolean>;
}

export interface MockEntity extends HassEntityState {
  /** Replaces the state like Home Assistant does: new state object, new hass object. */
  setState(newState: string, attributes?: Record<string, unknown>): void;
}

const FIXED_TIMESTAMP = '2026-11-29T12:00:00+00:00';

export class HomeAssistantMock {
  public hass: HomeAssistant & {
    states: Record<string, HassEntityState>;
    entities: Record<string, HassEntityRegistryEntry>;
  };

  private readonly cards: LovelaceCardElement[] = [];

  constructor(language = 'en') {
    this.hass = {
      states: {},
      entities: {},
      language,
      locale: { language },
      localize: jest.fn((key: string) => `[${key}]`),
      formatEntityState: jest.fn((stateObj: HassEntityState) => stateObj.state),
    };
  }

  addEntity(name: string, state = '', attributes: Record<string, unknown> = {}): MockEntity {
    const entityId = name.toLowerCase().replace(/[-\s]/g, '_');
    const entity: MockEntity = {
      entity_id: entityId,
      state,
      attributes: { friendly_name: name, ...attributes },
      last_changed: FIXED_TIMESTAMP,
      last_updated: FIXED_TIMESTAMP,
      setState: (newState: string, newAttributes?: Record<string, unknown>) => {
        this.updateState(entityId, newState, newAttributes);
      },
    };
    this.hass.states[entityId] = entity;
    return entity;
  }

  addRegistryEntry(
    entityId: string,
    entry: Omit<HassEntityRegistryEntry, 'entity_id'>
  ): HassEntityRegistryEntry {
    const registryEntry: HassEntityRegistryEntry = { entity_id: entityId, ...entry };
    this.hass.entities[entityId] = registryEntry;
    return registryEntry;
  }

  addCard(type: string, config: unknown): LovelaceCardElement {
    const elementName = type.replace('custom:', '');
    const card = document.createElement(elementName) as LovelaceCardElement;
    card.setConfig(config);
    card.hass = this.hass;
    document.body.appendChild(card);
    this.cards.push(card);
    return card;
  }

  private updateState(entityId: string, state: string, attributes?: Record<string, unknown>): void {
    const previous = this.hass.states[entityId];
    if (!previous) {
      throw new Error(`HomeAssistantMock: unknown entity ${entityId}`);
    }
    const next: HassEntityState = {
      ...previous,
      state,
      attributes: attributes ? { ...previous.attributes, ...attributes } : previous.attributes,
    };
    this.hass = { ...this.hass, states: { ...this.hass.states, [entityId]: next } };
    for (const card of this.cards) {
      card.hass = this.hass;
    }
  }
}

export function makeConfig(overrides: Record<string, unknown> = {}): NormalizedConfig {
  return normalizeConfig({
    type: 'custom:season-wheel-card',
    entity: 'sensor.four_seasons_astronomical_current_season',
    ...overrides,
  });
}

/**
 * The example from konzept.md appendix B: autumn on 29.11.2026, 75.3 % through. Plain SolsticeHub
 * dates (`last_start`) are local midnight, the solstice timestamps exact instants, as the resolver
 * produces them.
 */
export function makeAutumnWheelData(): WheelData {
  return {
    current: {
      id: 'autumn',
      name: 'Autumn',
      icon: 'mdi:leaf',
      start: new Date(2026, 8, 23),
      end: new Date('2026-12-21T20:49:59Z'),
    },
    previous: {
      id: 'summer',
      name: 'Summer',
      icon: 'mdi:white-balance-sunny',
      start: new Date(2026, 5, 21),
      end: new Date(2026, 8, 23),
    },
    next: {
      id: 'winter',
      name: 'Winter',
      icon: 'mdi:snowflake',
      start: new Date('2026-12-21T20:49:59Z'),
      end: new Date('2027-03-20T20:24:32Z'),
    },
    hidden: { id: 'spring', name: 'Spring', icon: 'mdi:flower' },
    progress: 75.3,
  };
}

/** Start dates of one SolsticeHub date sensor: state = next start, attribute `last_start`. */
export interface SolsticeHubDates {
  next: string;
  last: string;
}

export interface SolsticeHubCalendarOptions {
  /** Entity id prefix, e.g. `four_seasons_meteorological` for a second calendar. */
  prefix?: string;
  deviceId?: string;
  season?: string;
  progress?: unknown;
  dates?: Partial<Record<'spring' | 'summer' | 'autumn' | 'winter', SolsticeHubDates>>;
}

/** Sensor ids of one SolsticeHub calendar created by `addSolsticeHubCalendar`. */
export interface SolsticeHubCalendar {
  deviceId: string;
  currentSeason: string;
  spring: string;
  summer: string;
  autumn: string;
  winter: string;
}

/** The astronomical calendar on 29.11.2026 as in konzept.md section 2. */
export const SOLSTICEHUB_EXAMPLE_DATES: Record<
  'spring' | 'summer' | 'autumn' | 'winter',
  SolsticeHubDates
> = {
  spring: { next: '2027-03-20T20:24:32+00:00', last: '2026-03-20' },
  summer: { next: '2027-06-21T14:10:44+00:00', last: '2026-06-21' },
  autumn: { next: '2027-09-23T06:01:30+00:00', last: '2026-09-23' },
  winter: { next: '2026-12-21T20:49:59+00:00', last: '2025-12-21' },
};

const SOLSTICEHUB_SENSOR_KEYS = {
  spring: 'spring_equinox',
  summer: 'summer_solstice',
  autumn: 'autumn_equinox',
  winter: 'winter_solstice',
} as const;

/**
 * Adds the five SolsticeHub sensors the card reads (current season plus four date sensors), each
 * with a registry entry on one shared device, like the HA frontend delivers them.
 */
export function addSolsticeHubCalendar(
  mock: HomeAssistantMock,
  options: SolsticeHubCalendarOptions = {}
): SolsticeHubCalendar {
  const prefix = options.prefix ?? 'four_seasons_astronomical';
  const deviceId = options.deviceId ?? `device_${prefix}`;
  const dates = { ...SOLSTICEHUB_EXAMPLE_DATES, ...options.dates };
  const currentSeason = `sensor.${prefix}_current_season`;
  mock.addEntity(currentSeason, options.season ?? 'autumn', {
    season_progress: 'progress' in options ? options.progress : 75.3,
    season_age: 67,
    mode: 'astronomical',
    hemisphere: 'northern',
    icon: 'mdi:leaf',
  });
  mock.addRegistryEntry(currentSeason, {
    device_id: deviceId,
    platform: 'solsticehub',
    translation_key: 'current_season',
  });
  const calendar: SolsticeHubCalendar = {
    deviceId,
    currentSeason,
    spring: '',
    summer: '',
    autumn: '',
    winter: '',
  };
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    const key = SOLSTICEHUB_SENSOR_KEYS[season];
    const entityId = `sensor.${prefix}_${key}`;
    mock.addEntity(entityId, dates[season].next, { last_start: dates[season].last, days_until: 0 });
    mock.addRegistryEntry(entityId, {
      device_id: deviceId,
      platform: 'solsticehub',
      translation_key: key,
    });
    calendar[season] = entityId;
  }
  return calendar;
}

/** Children of a shadow root without the <style> elements Lit adds in jsdom (no adoptedStyleSheets). */
export function shadowChildren(element: Element): Element[] {
  return Array.from(element.shadowRoot?.children ?? []).filter(
    (child) => child.tagName !== 'STYLE'
  );
}

/** Lets every pending promise callback run; needs real timers. */
export function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Changes an entity added through the mock (also via `addSolsticeHubCalendar`) like HA does. */
export function setEntityState(
  mock: HomeAssistantMock,
  entityId: string,
  state: string,
  attributes?: Record<string, unknown>
): void {
  const entity = mock.hass.states[entityId] as MockEntity | undefined;
  if (!entity) {
    throw new Error(`setEntityState: unknown entity ${entityId}`);
  }
  entity.setState(state, attributes);
}
