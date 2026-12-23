import type { Vector3 } from "@babylonjs/core/Maths/math.vector";

/** Whether a look from a point meets an upright box within `reach` metres. */
export function lookReachesBox(
  from: Vector3,
  facing: Vector3,
  low: Vector3,
  high: Vector3,
  reach: number,
): boolean {
  let [enters, leaves] = [0, reach];
  for (const axis of ["x", "y", "z"] as const) {
    const [start, along] = [from[axis], facing[axis]];
    if (Math.abs(along) < 1e-6) {
      if (start < low[axis] || start > high[axis]) return false;
      continue;
    }
    const [one, other] = [(low[axis] - start) / along, (high[axis] - start) / along];
    enters = Math.max(enters, Math.min(one, other));
    leaves = Math.min(leaves, Math.max(one, other));
  }
  return enters <= leaves;
}
