// Structural subset of the Home Assistant frontend object. The card reads only these fields, so it
// does not depend on any Home Assistant frontend package.

export interface HassEntityState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed: string;
  last_updated: string;
}

export interface HassEntityRegistryEntry {
  entity_id: string;
  device_id?: string;
  platform?: string;
  translation_key?: string;
}

export interface HassLocale {
  language: string;
  number_format?: string;
  date_format?: string;
  time_format?: string;
}

export interface HomeAssistant {
  states: Record<string, HassEntityState>;
  entities?: Record<string, HassEntityRegistryEntry>;
  language?: string;
  locale?: HassLocale;
  formatEntityState?: (stateObj: HassEntityState) => string;
  localize?: (key: string, ...args: unknown[]) => string;
}
