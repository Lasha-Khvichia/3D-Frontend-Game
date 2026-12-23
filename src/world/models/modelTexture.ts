import { Constants } from "@babylonjs/core/Engines/constants";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";

/**
 * A picture baked in Blender, read the way round its model expects. It
 * repeats across, because the barrel's goes round it twice, and never up.
 */
export function modelTexture(scene: Scene, path: string): Texture {
  const texture = new Texture(`${import.meta.env.BASE_URL}${path}`, scene, { invertY: false });
  texture.wrapU = Constants.TEXTURE_WRAP_ADDRESSMODE;
  texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  texture.anisotropicFilteringLevel = 4;
  return texture;
}
