import { buildSentence, buildViewModel } from '../../src/i18n/view-model';
import { HomeAssistantMock, makeAutumnWheelData, makeConfig } from '../helpers';

describe('buildViewModel', () => {
  test('is not implemented yet and throws', () => {
    const { hass } = new HomeAssistantMock();
    expect(() => buildViewModel(makeAutumnWheelData(), makeConfig(), hass)).toThrow(
      'not implemented'
    );
  });
});

describe('buildSentence', () => {
  test('is not implemented yet and throws', () => {
    const { hass } = new HomeAssistantMock();
    expect(() => buildSentence(makeAutumnWheelData(), hass)).toThrow('not implemented');
  });
});
