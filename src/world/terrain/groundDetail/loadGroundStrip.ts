import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture2DArray } from "@babylonjs/core/Materials/Textures/rawTexture2DArray";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import {
  decodeGroundStrip,
  type DecodedStrip,
  type StripAnswer,
  type StripRequest,
} from "./decodeGroundStrip";

/**
 * Fetches one strip of square layers, stacked top to bottom, and makes it a
 * texture array: one layer per square, mipmapped and repeating.
 *
 * One array is one sampler. Eight separate textures would take eight, and the
 * ground's material already holds the shadow maps, the clouds, the mountains'
 * shade and the footprints; WebGL2 promises only sixteen.
 */
export async function loadGroundStrip(scene: Scene, path: string): Promise<RawTexture2DArray> {
  const url = new URL(`${import.meta.env.BASE_URL}${path}`, location.href).href;
  // Every level is allocated and built by the GPU, but Babylon's WebGPU engine
  // builds them for the first layer only (`halveLayers`). There, every level
  // below the first is built in the worker and sent over the top, for all layers.
  const isWebGPU = scene.getEngine().isWebGPU;
  const { width, layers, levels } = await decodeOffThread(url, isWebGPU);
  const texture = new RawTexture2DArray(
    levels[0]!,
    width,
    width,
    layers,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  for (let index = 1; index < levels.length; index += 1) {
    texture.updateMipLevel(levels[index]!, index);
  }
  texture.name = path;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  // The ground is mostly seen at a slant; without this it blurs a few metres out.
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

/** Decodes in a worker; where there are no workers (the headless harness), in place. */
function decodeOffThread(url: string, allLevels: boolean): Promise<DecodedStrip> {
  if (typeof Worker === "undefined") return decodeGroundStrip(url, allLevels);
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./groundStrip.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (event: MessageEvent<StripAnswer>) => {
      worker.terminate();
      if ("error" in event.data) reject(new Error(event.data.error));
      else resolve(event.data.strip);
    };
    worker.onerror = (error) => {
      worker.terminate();
      reject(new Error(`ground strip worker failed: ${error.message}`));
    };
    worker.postMessage({ url, allLevels } satisfies StripRequest);
  });
}
