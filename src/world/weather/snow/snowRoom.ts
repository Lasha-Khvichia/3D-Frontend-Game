import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";

/** Metres kept free over a mesh in any season, and the steps more is added in. */
export const LEAST_ROOM = 3;
const STEP = 4;

/** Metres to leave over everything snow stands on, when it stands this deep somewhere. */
export function roomFor(deepest: number): number {
  return LEAST_ROOM + STEP * Math.max(0, Math.ceil((deepest - LEAST_ROOM) / STEP));
}

/**
 * Snow lifts the ground and the roofs' covers in their shaders, which Babylon
 * cannot see: without the room, one just under the view would be left out
 * with its snow in sight.
 */
export function leaveRoom(mesh: Mesh, metres: number): void {
  const drawn = mesh.geometry?.extend;
  if (!drawn) return;
  const top = drawn.maximum.add(new Vector3(0, metres, 0));
  mesh.setBoundingInfo(new BoundingInfo(drawn.minimum, top));
}
