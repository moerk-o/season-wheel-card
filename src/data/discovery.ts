import type { HomeAssistant } from '../hass-types.js';
import { SEASON_ORDER, type SeasonId } from '../types.js';

export const SOLSTICEHUB_PLATFORM = 'solsticehub';

/** `translation_key` of the SolsticeHub sensor that holds the start dates of each season. */
export const SEASON_SENSOR_KEYS: Readonly<Record<SeasonId, string>> = {
  spring: 'spring_equinox',
  summer: 'summer_solstice',
  autumn: 'autumn_equinox',
  winter: 'winter_solstice',
};

/**
 * Finds the four SolsticeHub date sensors on the same device as `entityId`. Returns their entity
 * ids per season; empty when `entityId` is not a registered SolsticeHub entity or the frontend has
 * no entity registry.
 */
export function discoverSeasonSensors(
  hass: HomeAssistant,
  entityId: string
): Partial<Record<SeasonId, string>> {
  const entities = hass.entities ?? {};
  const own = entities[entityId];
  const result: Partial<Record<SeasonId, string>> = {};
  if (!own || own.platform !== SOLSTICEHUB_PLATFORM || !own.device_id) {
    return result;
  }
  for (const [siblingId, entry] of Object.entries(entities)) {
    // Another integration may attach entities to the same device; only SolsticeHub's own keys count.
    if (entry.device_id !== own.device_id || entry.platform !== SOLSTICEHUB_PLATFORM) {
      continue;
    }
    const season = SEASON_ORDER.find((id) => SEASON_SENSOR_KEYS[id] === entry.translation_key);
    if (season) {
      result[season] = siblingId;
    }
  }
  return result;
}
