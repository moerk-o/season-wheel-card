import { resolveWheelData } from '../../src/data/resolve';
import { HomeAssistantMock, makeConfig } from '../helpers';

describe('resolveWheelData', () => {
  test('is not implemented yet and throws', () => {
    const { hass } = new HomeAssistantMock();
    expect(() => resolveWheelData(makeConfig(), hass)).toThrow('not implemented');
  });
});
