import type { HomeAssistant } from '../hass-types.js';
import type { WheelData } from '../types.js';
import type { NormalizedConfig } from './config.js';

export type ResolveResult =
  | { ok: true; data: WheelData }
  | {
      ok: false;
      reason: 'entity_missing' | 'entity_unavailable' | 'invalid_state';
      entity: string;
    };

export function resolveWheelData(_config: NormalizedConfig, _hass: HomeAssistant): ResolveResult {
  throw new Error('not implemented');
}
