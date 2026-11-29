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

/** The example from konzept.md appendix B: autumn on 29.11.2026, 75.3 % through. */
export function makeAutumnWheelData(): WheelData {
  return {
    current: {
      id: 'autumn',
      name: 'Autumn',
      icon: 'mdi:leaf',
      start: new Date('2026-09-23T00:00:00Z'),
      end: new Date('2026-12-21T20:49:59Z'),
    },
    previous: {
      id: 'summer',
      name: 'Summer',
      icon: 'mdi:white-balance-sunny',
      start: new Date('2026-06-21T00:00:00Z'),
      end: new Date('2026-09-23T00:00:00Z'),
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
