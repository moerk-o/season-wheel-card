import {
  CENTER,
  RADIUS,
  VIEWBOX,
  arcPath,
  polar,
  round3,
  wedgePath,
} from '../../src/wheel/geometry';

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

describe('round3', () => {
  test.each([
    [230.00000000000003, 230],
    [1e-14, 0],
    [18.86512, 18.865],
    [167.3985, 167.399],
    [-0.0004, -0],
    [11.5, 11.5],
  ])('%p rounds to %p', (input, expected) => {
    expect(round3(input)).toBe(expected);
  });
});

describe('wedgePath', () => {
  test('quarter wedge from 0 to 90 degrees uses the small arc and closes at the center', () => {
    expect(wedgePath(0, 90)).toBe('M230 236 L230 14 A222 222 0 0 1 452 236 Z');
  });

  test('the 144 degree current season wedge is symmetric around the top and uses the small arc', () => {
    expect(wedgePath(-72, 72)).toBe('M230 236 L18.865 167.398 A222 222 0 0 1 441.135 167.398 Z');
  });

  test('a span of exactly 180 degrees still uses the small arc flag', () => {
    expect(wedgePath(0, 180)).toBe('M230 236 L230 14 A222 222 0 0 1 230 458 Z');
  });

  test('a span above 180 degrees sets the large arc flag', () => {
    expect(wedgePath(-144, 72)).toBe('M230 236 L99.512 415.602 A222 222 0 1 1 441.135 167.398 Z');
  });

  test('coordinates are rounded to three decimals without floating point noise', () => {
    const path = wedgePath(-72, -72 + 144 * 0.753);
    const numbers = path.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? [];
    expect(numbers.length).toBeGreaterThan(0);
    for (const value of numbers) {
      expect(value).toMatch(/^-?\d+(\.\d{1,3})?$/);
    }
  });
});

describe('arcPath', () => {
  test('quarter arc from 0 to 90 degrees is open: no line to the center, no Z', () => {
    expect(arcPath(0, 90, 100)).toBe('M230 136 A100 100 0 0 1 330 236');
  });

  test('the progress track over the current field at radius 216.5 uses the small arc', () => {
    expect(arcPath(-72, 72, 216.5)).toBe('M24.096 169.098 A216.5 216.5 0 0 1 435.904 169.098');
  });

  test('a span of exactly 180 degrees still uses the small arc flag', () => {
    expect(arcPath(0, 180, 222)).toBe('M230 14 A222 222 0 0 1 230 458');
  });

  test('a span above 180 degrees sets the large arc flag', () => {
    expect(arcPath(-144, 72, 222)).toBe('M99.512 415.602 A222 222 0 1 1 441.135 167.398');
  });

  test('a zero-length arc starts and ends at the same point', () => {
    expect(arcPath(-72, -72, 216.5)).toBe('M24.096 169.098 A216.5 216.5 0 0 1 24.096 169.098');
  });

  test('coordinates and radius are rounded to three decimals without floating point noise', () => {
    const path = arcPath(-72, -72 + 144 * 0.753, 216.12345);
    expect(path).toMatch(/^M\S+ \S+ A216\.123 216\.123 0 0 1 \S+ \S+$/);
    const numbers = path.match(/-?\d+(\.\d+)?(e-?\d+)?/g) ?? [];
    expect(numbers.length).toBeGreaterThan(0);
    for (const value of numbers) {
      expect(value).toMatch(/^-?\d+(\.\d{1,3})?$/);
    }
  });
});
