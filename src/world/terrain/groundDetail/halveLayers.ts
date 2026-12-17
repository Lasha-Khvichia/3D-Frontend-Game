/**
 * The next smaller mip level of every layer in an RGBA texture array: each
 * texel the average of the four beneath it. `size` is the width of one square
 * layer at the level given; the result is half that, for all layers.
 *
 * Needed on WebGPU only. Babylon's WebGPU engine builds the mip levels of the
 * first layer of an array and leaves the rest empty, so far ground read black
 * on every layer but the meadow. WebGL builds all layers itself.
 */
export function halveLayers(
  pixels: Uint8Array,
  size: number,
  layers: number,
): Uint8Array<ArrayBuffer> {
  const half = size / 2;
  const out = new Uint8Array(half * half * layers * 4);
  for (let layer = 0; layer < layers; layer += 1) {
    const from = layer * size * size * 4;
    const to = layer * half * half * 4;
    for (let row = 0; row < half; row += 1) {
      const above = from + row * 2 * size * 4;
      const below = above + size * 4;
      for (let column = 0; column < half; column += 1) {
        const left = column * 8;
        const at = to + (row * half + column) * 4;
        for (let channel = 0; channel < 4; channel += 1) {
          const sum =
            pixels[above + left + channel]! +
            pixels[above + left + 4 + channel]! +
            pixels[below + left + channel]! +
            pixels[below + left + 4 + channel]!;
          out[at + channel] = (sum + 2) >> 2;
        }
      }
    }
  }
  return out;
}
