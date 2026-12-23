import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { modelTexture } from "../models/modelTexture";
import { frostSurface } from "../seasons/FrostPlugin";
import { snowSurface } from "../weather/snow/SnowGroundPlugin";

/**
 * Oak and iron from the two pictures Blender baked. A standard material like
 * every other here, so clouds shade it, lamps light it, and frost and snow
 * settle on its head.
 */
export function createBarrelMaterial(scene: Scene): StandardMaterial {
  const material = new StandardMaterial("barrel", scene);
  material.diffuseTexture = modelTexture(scene, "models/barrel-colour.webp");
  material.specularColor = Color3.Black();
  // The normal map is glTF's way round, seen in the game's mirrored space.
  material.invertNormalMapX = true;
  frostSurface(material);
  snowSurface(material);
  return material;
}

/** The grooves and hoops as bumps in the light. Fetched only when a setting asks for it. */
export function barrelRelief(scene: Scene): Texture {
  return modelTexture(scene, "models/barrel-relief.webp");
}
