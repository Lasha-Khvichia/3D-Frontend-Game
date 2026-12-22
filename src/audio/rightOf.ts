/**
 * How far to the right a sound comes from, -1 to 1, for a listener whose yaw
 * is `facing`: right of the way they face is (cos, -sin) of it. Within a metre
 * it moves to the middle.
 */
export const rightOf = (dx: number, dz: number, facing: number): number =>
  (dx * Math.cos(facing) - dz * Math.sin(facing)) / Math.max(1, Math.hypot(dx, dz));
