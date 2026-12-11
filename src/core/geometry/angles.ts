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
