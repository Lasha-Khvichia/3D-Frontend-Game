import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { World } from "./buildWorld";

/** How squarely the player must face a fire to tend it: 1 straight at it, 0 side on. */
const FACING_IT = 0.55;

/**
 * The fire within reach that the player is looking at: the key puts it out,
 * or lights it again. Answers the line to show, or an empty string.
 *
 * Looked at, because in a small cottage a window can be within reach too, and
 * the same key works its shutters.
 */
export function tendFire({ fires, eye }: World, facing: Vector3, pressed: boolean): string {
  const hearth = fires.inReach(eye);
  if (!hearth) return "";
  const [x, z] = [hearth.firePoint.x - eye.x, hearth.firePoint.z - eye.z];
  const squarely =
    (facing.x * x + facing.z * z) / (Math.hypot(facing.x, facing.z) * Math.hypot(x, z));
  if (!(squarely > FACING_IT)) return "";
  if (pressed) fires.tend(hearth);
  return hearth.isLit ? "E  put out the fire" : "E  light the fire";
}
