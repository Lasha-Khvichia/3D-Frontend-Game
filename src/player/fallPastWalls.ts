import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

const rest = new Vector3();

/**
 * Finishes a fall the solver cut short beside a wall, and returns how far the
 * player moved up or down in all since `fromY`.
 *
 * Sliding along a face, Babylon's solver throws away what is left of a move
 * once it is under 1 cm (`CollisionsEpsilon * 10`, in units of the
 * ellipsoid). Near the top of a jump, and every step once standing, a step's
 * fall is smaller than that. So pushing into a wall stopped the fall with
 * nothing underfoot: the player counted as standing, and hung on the wall for
 * as long as they pushed. What is left of the fall is asked again straight
 * down, which a wall cannot stop and a floor still does.
 */
export function fallPastWalls(bean: AbstractMesh, wanted: Vector3, fromY: number): number {
  const moved = bean.position.y - fromY;
  const sideways = wanted.x !== 0 || wanted.z !== 0;
  // Only a fall that stopped short with nothing lifting the player. One who
  // rose was carried up a slope, and has a floor; asked to drop again, they
  // would slide back down it.
  if (wanted.y >= 0 || moved <= wanted.y || moved > 0 || !sideways) return moved;

  rest.set(0, wanted.y - moved, 0);
  bean.computeWorldMatrix(true);
  bean.moveWithCollisions(rest);
  return bean.position.y - fromY;
}
