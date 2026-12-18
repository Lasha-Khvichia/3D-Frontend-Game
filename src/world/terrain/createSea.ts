import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { VIEW_DISTANCE_METRES } from "../distanceFog";
import { extentSpan, type GridExtent } from "./gridExtent";
import { DEEP_SEA_FLOOR, SEA_LEVEL } from "./terrainConstants";
import { DEEP } from "./terrainColour";

/**
 * The sea: one sheet of water to the horizon, and a dark floor under it.
 *
 * Two triangles each, whatever the size. The water is see-through so the
 * sand shows under the shallows — which is also why there has to be a floor.
 * The terrain stops at the edge of its grid, and see-through water over
 * nothing shows the sky, so the open sea would look paler than the bay.
 */
export function createSea(scene: Scene, extent: GridExtent): Mesh[] {
  const { width, depth } = extentSpan(extent);
  // Square, over the middle of the grid, and wide enough that from any edge
  // of it there is still sea out to the fog.
  const metres = Math.max(width, depth) + VIEW_DISTANCE_METRES * 2;
  const middleX = extent.originX + width / 2;
  const middleZ = extent.originZ + depth / 2;
  const water = CreateGround("sea", { width: metres, height: metres }, scene);
  water.position.set(middleX, SEA_LEVEL, middleZ);
  const surface = new StandardMaterial("sea-water", scene);
  surface.diffuseColor = new Color3(0.1, 0.3, 0.4);
  // Glints of sun on the water are most of what makes it read as water.
  surface.specularColor = new Color3(0.4, 0.4, 0.4);
  surface.specularPower = 96;
  surface.alpha = 0.8;
  // Seen from under the water too, by a swimmer. Decided here, at load: on
  // WebGPU which faces are drawn is part of the compiled pipeline, so
  // switching it on a dive would stall the frame building a new one.
  surface.backFaceCulling = false;
  water.material = surface;

  const floor = CreateGround("sea-floor", { width: metres, height: metres }, scene);
  floor.position.set(middleX, DEEP_SEA_FLOOR - 0.5, middleZ);
  const bed = new StandardMaterial("sea-floor", scene);
  // The same colour the terrain paints its own deep seabed, so the join
  // between the two — where terrain squares stop being built — cannot be seen.
  bed.diffuseColor = new Color3(...DEEP);
  bed.specularColor = Color3.Black();
  floor.material = bed;

  for (const mesh of [water, floor]) {
    mesh.isPickable = false;
    mesh.checkCollisions = false;
    mesh.freezeWorldMatrix();
  }
  return [water, floor];
}
