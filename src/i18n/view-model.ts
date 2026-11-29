import type { NormalizedConfig } from '../data/config.js';
import type { HomeAssistant } from '../hass-types.js';
import type { SentenceViewModel, WheelData, WheelViewModel } from '../types.js';

export function buildViewModel(
  _data: WheelData,
  _config: NormalizedConfig,
  _hass: HomeAssistant
): WheelViewModel {
  throw new Error('not implemented');
}

export function buildSentence(_data: WheelData, _hass: HomeAssistant): SentenceViewModel {
  throw new Error('not implemented');
}
