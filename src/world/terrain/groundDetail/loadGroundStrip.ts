import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import { halveLayers } from "./halveLayers";

/**
 * Fetches one strip of square layers, stacked top to bottom, and makes it a
 * texture array: one layer per square, mipmapped and repeating.
 *
 * One array is one sampler. Eight separate textures would take eight, and the
 * ground's material already holds the shadow maps, the clouds, the mountains'
 * shade and the footprints; WebGL2 promises only sixteen.
 *
 * Decoded with no colour conversion and no premultiplied alpha. These are
 * ratios and normals, not pictures: a browser that "corrected" them would
 * change the ground's colour and tilt its light.
 */
export async function loadGroundStrip(scene: Scene, path: string): Promise<RawTexture2DArray> {
  const response = await fetch(`${import.meta.env.BASE_URL}${path}`);
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const { width, height } = bitmap;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error(`${path}: no 2D canvas to decode it on`);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer);
  const layers = height / width;

  // Every level is allocated and built by the GPU, but Babylon's WebGPU engine
  // builds them for the first layer only (`halveLayers`). There, every level
  // below the first is built here and sent over the top, for all layers.
  const texture = new RawTexture2DArray(
    pixels,
    width,
    width,
    layers,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  if (scene.getEngine().isWebGPU) {
    let level: Uint8Array = pixels;
    for (let size = width, index = 1; size > 1; size /= 2, index += 1) {
      level = halveLayers(level, size, layers);
      texture.updateMipLevel(level, index);
    }
  }
  texture.name = path;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  // The ground is mostly seen at a slant; without this it blurs a few metres out.
  texture.anisotropicFilteringLevel = 8;
  return texture;
}
