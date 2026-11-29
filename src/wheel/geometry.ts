export const VIEWBOX = { width: 460, height: 350 } as const;
export const CENTER = { x: 230, y: 236 } as const;
export const RADIUS = 222;

/** Point at distance r from CENTER; angles are measured clockwise from the top (12 o'clock). */
export function polar(r: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: CENTER.x + r * Math.sin(rad), y: CENTER.y - r * Math.cos(rad) };
}

/**
 * Rounds to three decimals. Keeps attribute and path strings short and free of floating point
 * noise such as 230.00000000000003 or 1e-14.
 */
export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function fmt(value: number): string {
  return String(round3(value));
}

/** Closed pie slice from CENTER to the rim, running clockwise from startDeg to endDeg. */
export function wedgePath(startDeg: number, endDeg: number): string {
  const a = polar(RADIUS, startDeg);
  const b = polar(RADIUS, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return (
    `M${fmt(CENTER.x)} ${fmt(CENTER.y)} L${fmt(a.x)} ${fmt(a.y)} ` +
    `A${fmt(RADIUS)} ${fmt(RADIUS)} 0 ${largeArc} 1 ${fmt(b.x)} ${fmt(b.y)} Z`
  );
}

/**
 * Open arc at the given radius around CENTER, running clockwise from startDeg to endDeg, without
 * lines to the center. Meant to be stroked, so its thickness comes from CSS.
 */
export function arcPath(startDeg: number, endDeg: number, radius: number): string {
  const a = polar(radius, startDeg);
  const b = polar(radius, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M${fmt(a.x)} ${fmt(a.y)} A${fmt(radius)} ${fmt(radius)} 0 ${largeArc} 1 ${fmt(b.x)} ${fmt(b.y)}`;
}
