import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { createRockCollider } from "../rocks/createRockCollider";
import type { BarrelPlace } from "./barrelPlaces";
import { BARREL_HEIGHT, BARREL_RADIUS } from "./barrelShape";

const SIDES = 8;

/**
 * What the player bumps into: an upright eight-sided block round each barrel,
 * one mesh for a whole settlement. Plumb, level on top and with no material,
 * for the reasons `createRockCollider` gives. It can be stood on.
 *
 * Its back is square and reaches the wall. Left round, the gap behind the
 * barrel was a crease the solver squeezed the player into, 17 cm deep into
 * the barrel; cut off at a slant, it met the wall at a sharp angle and did the
 * same. Square on, it meets the wall as a chimney stack does.
 */
export function createBarrelColliders(
  scene: Scene,
  name: string,
  places: readonly BarrelPlace[],
): Mesh | null {
  const blocks = places.map(({ x, z, scale, outX, outZ, toWall }, index) => {
    const radius = BARREL_RADIUS * scale;
    const outline = Array.from({ length: SIDES }, (_, side) => {
      const angle = (side / SIDES) * Math.PI * 2;
      // In the wall's own terms: along it, and out of it.
      let along = (Math.cos(angle) * -outZ + Math.sin(angle) * outX) * radius;
      let out = (Math.cos(angle) * outX + Math.sin(angle) * outZ) * radius;
      if (out < -0.01) {
        along = Math.abs(along) < 0.01 ? 0 : Math.sign(along) * radius;
        out = -toWall;
      }
      return [x - outZ * along + outX * out, z + outX * along + outZ * out] as const;
    });
    return createRockCollider(scene, `${name}-${index}`, outline, [x, z], 0, BARREL_HEIGHT * scale);
  });
  const merged = blocks.length > 0 ? Mesh.MergeMeshes(blocks, true) : null;
  if (!merged) return null;
  merged.name = name;
  merged.isVisible = false;
  merged.isPickable = false;
  merged.checkCollisions = true;
  merged.freezeWorldMatrix();
  return merged;
}
