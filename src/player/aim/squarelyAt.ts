type Flat = { readonly x: number; readonly z: number };

/** How squarely a look points at something, on the level: 1 straight at it, 0 side on, -1 away. */
export function squarelyAt(eye: Flat, facing: Flat, thing: Flat): number {
  const [x, z] = [thing.x - eye.x, thing.z - eye.z];
  const length = Math.hypot(facing.x, facing.z) * Math.hypot(x, z);
  return length > 0 ? (facing.x * x + facing.z * z) / length : 1;
}
