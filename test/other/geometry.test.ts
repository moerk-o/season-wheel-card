import { CENTER, RADIUS, VIEWBOX, polar, wedgePath } from '../../src/wheel/geometry';

describe('geometry constants', () => {
  test('match the mockup viewBox, center and radius', () => {
    expect(VIEWBOX).toEqual({ width: 460, height: 350 });
    expect(CENTER).toEqual({ x: 230, y: 236 });
    expect(RADIUS).toBe(222);
  });
});

describe('polar', () => {
  test.each([
    [0, 230, 14],
    [90, 452, 236],
    [180, 230, 458],
    [-90, 8, 236],
    [270, 8, 236],
  ])('angle %i degrees at full radius lands at (%d, %d)', (angle, x, y) => {
    const point = polar(RADIUS, angle);
    expect(point.x).toBeCloseTo(x, 9);
    expect(point.y).toBeCloseTo(y, 9);
  });

  test('radius zero returns the center for any angle', () => {
    expect(polar(0, 123)).toEqual({ x: 230, y: 236 });
  });

  test('neighbour label anchor at 62 % radius and -103 degrees lies left of and below the center', () => {
    const point = polar(RADIUS * 0.62, -103);
    expect(point.x).toBeCloseTo(95.888, 3);
    expect(point.y).toBeCloseTo(266.962, 3);
  });
});

describe('wedgePath', () => {
  test('quarter wedge from 0 to 90 degrees uses the small arc and closes at the center', () => {
    expect(wedgePath(0, 90)).toBe('M230 236 L230 14 A222 222 0 0 1 452 236 Z');
  });

  test('current season wedge from -72 to 72 degrees is symmetric around the top', () => {
    const path = wedgePath(-72, 72);
    expect(path).toBe('M230 236 L18.865 167.398 A222 222 0 0 1 441.135 167.398 Z');
  });

  test('a span of exactly 180 degrees still uses the small arc flag', () => {
    expect(wedgePath(0, 180)).toBe('M230 236 L230 14 A222 222 0 0 1 230 458 Z');
  });

  test('a span above 180 degrees sets the large arc flag', () => {
    expect(wedgePath(-144, 72)).toMatch(/^M230 236 L\S+ \S+ A222 222 0 1 1 /);
  });
});
