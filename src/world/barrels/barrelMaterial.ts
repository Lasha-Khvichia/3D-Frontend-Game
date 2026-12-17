import { Constants } from "@babylonjs/core/Engines/constants";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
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

/** The side's picture goes twice round the barrel, so it repeats across and never up. */
function modelTexture(scene: Scene, path: string): Texture {
  const texture = new Texture(`${import.meta.env.BASE_URL}${path}`, scene, { invertY: false });
  texture.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
  texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}
