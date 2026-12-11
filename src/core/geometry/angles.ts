const RADIANS_PER_DEGREE = Math.PI / 180;
const DEGREES_PER_RADIAN = 180 / Math.PI;

/** An angle in degrees, in radians. */
export function toRadians(degrees: number): number {
  return degrees * RADIANS_PER_DEGREE;
}

/** An angle in radians, in degrees. */
export function toDegrees(radians: number): number {
  return radians * DEGREES_PER_RADIAN;
}

/** The angle between two directions, in radians, from 0 to π. */
export function angleBetween(a: number, b: number): number {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
}
