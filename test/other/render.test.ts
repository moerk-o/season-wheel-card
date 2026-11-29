import type { WheelViewModel } from '../../src/types';
import { renderWheel } from '../../src/wheel/render';

const VIEW_MODEL: WheelViewModel = {
  current: {
    id: 'autumn',
    icon: 'mdi:leaf',
    name: 'Autumn',
    percent: '75 %',
    start: '23.09.2026',
    until: 'until',
    end: '21.12.2026',
  },
  previous: {
    id: 'summer',
    icon: 'mdi:white-balance-sunny',
    name: 'Summer',
    range: '21.06. - 23.09.',
  },
  next: { id: 'winter', icon: 'mdi:snowflake', name: 'Winter', range: '21.12. - 20.03.' },
  hidden: { id: 'spring' },
  progress: 0.753,
  showProgress: true,
  showPercent: true,
};

describe('renderWheel', () => {
  test('is not implemented yet and throws', () => {
    expect(() => renderWheel(VIEW_MODEL)).toThrow('not implemented');
  });
});
