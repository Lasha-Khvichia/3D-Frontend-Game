import { halveLayers } from "./halveLayers";

/** A strip as raw RGBA: the full-size layers first, then each smaller level, if asked for. */
export type DecodedStrip = {
  readonly width: number;
  readonly layers: number;
  readonly levels: Uint8Array<ArrayBuffer>[];
};

/** What the worker is asked: the strip's full address, and whether to build every level. */
export type StripRequest = { readonly url: string; readonly allLevels: boolean };

/** What the worker answers: the strip, or why it could not make it. */
export type StripAnswer = { readonly strip: DecodedStrip } | { readonly error: string };

/**
 * Fetches one strip of square layers, stacked top to bottom, and decodes it to
 * raw RGBA. With `allLevels`, every mip level below the full size is built
 * too, by averaging (`halveLayers`).
 *
 * Decoded with no colour conversion and no premultiplied alpha. These are
 * ratios and normals, not pictures: a browser that "corrected" them would
 * change the ground's colour and tilt its light.
 *
 * Runs in a worker (`groundStrip.worker.ts`): decoding and averaging both
 * strips took 2.8 s on the main thread, and the page could not draw or answer
 * a click until it was done.
 */
export async function decodeGroundStrip(url: string, allLevels: boolean): Promise<DecodedStrip> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const { width, height } = bitmap;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error(`${url}: no 2D canvas to decode it on`);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const layers = height / width;

  const levels = [new Uint8Array(context.getImageData(0, 0, width, height).data.buffer)];
  if (allLevels) {
    for (let size = width; size > 1; size /= 2) {
      levels.push(halveLayers(levels[levels.length - 1]!, size, layers));
    }
  }
  return { width, layers, levels };
}
