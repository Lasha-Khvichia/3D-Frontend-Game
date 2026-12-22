import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import { hashed } from "../weather/weatherNoise";

const TEXELS = 256;
/** Sines laid over each other: whole turns across the tile, so its edges meet. */
const SINES = 28;
const MOST_TURNS = 17;
/** The net's own: finer, and none broad enough to show the tile repeating along a beach. */
const NET_SINES = 26;
const FEWEST_NET_TURNS = 9;
const MOST_NET_TURNS = 34;

/**
 * The small roughness of water, too fine to be waves: a tile whose red and
 * green are the slope of its surface, blue its height, and alpha a net of
 * winding lines that foam is cut from.
 */
export function createFineWater(scene: Scene): RawTexture {
  const height = new Float32Array(TEXELS * TEXELS);
  const slopeX = new Float32Array(TEXELS * TEXELS);
  const slopeZ = new Float32Array(TEXELS * TEXELS);
  const net = new Float32Array(TEXELS * TEXELS);
  const sine = Float32Array.from({ length: TEXELS }, (_, i) =>
    Math.sin((i / TEXELS) * Math.PI * 2),
  );
  for (let i = 0; i < NET_SINES; i += 1) {
    // Spread round every direction, or the net leans one way like brushed hair.
    const heading = ((i + hashed(i, 511)) / NET_SINES) * Math.PI;
    const turns = FEWEST_NET_TURNS + hashed(i, 512) * (MOST_NET_TURNS - FEWEST_NET_TURNS);
    const along = Math.round(Math.cos(heading) * turns);
    const across = Math.round(Math.sin(heading) * turns);
    const shift = Math.floor(hashed(i, 513) * TEXELS);
    for (let row = 0; row < TEXELS; row += 1) {
      for (let column = 0; column < TEXELS; column += 1) {
        const turn = along * column + across * row + shift;
        net[row * TEXELS + column]! += sine[turn & (TEXELS - 1)]! / turns;
      }
    }
  }
  for (let i = 0; i < SINES; i += 1) {
    const along = Math.round((hashed(i, 501) * 2 - 1) * MOST_TURNS);
    const across = Math.round((hashed(i, 502) * 2 - 1) * MOST_TURNS) || 1;
    const shift = Math.floor(hashed(i, 503) * TEXELS);
    const size = 1 / Math.hypot(along, across);
    for (let row = 0; row < TEXELS; row += 1) {
      for (let column = 0; column < TEXELS; column += 1) {
        const turn = along * column + across * row + shift;
        const at = row * TEXELS + column;
        const cosine = sine[(turn + TEXELS / 4) & (TEXELS - 1)]!;
        height[at]! += sine[turn & (TEXELS - 1)]! * size;
        slopeX[at]! += cosine * size * along;
        slopeZ[at]! += cosine * size * across;
      }
    }
  }
  const data = new Uint8Array(TEXELS * TEXELS * 4);
  const byte = (value: number): number => Math.min(255, Math.max(0, Math.round(value * 255)));
  for (let at = 0; at < height.length; at += 1) {
    data[at * 4] = byte(0.5 + slopeX[at]! * 0.12);
    data[at * 4 + 1] = byte(0.5 + slopeZ[at]! * 0.12);
    data[at * 4 + 2] = byte(0.5 + height[at]! * 0.35);
  }
  // Brightest where the sum crosses zero, which is along winding lines. Each
  // texel's brightness is its rank, so foam cut at a half covers half the water.
  const ranked = Array.from(net.keys()).sort((a, b) => Math.abs(net[b]!) - Math.abs(net[a]!));
  ranked.forEach((at, rank) => {
    data[at * 4 + 3] = byte(rank / ranked.length);
  });
  const tile = RawTexture.CreateRGBATexture(
    data,
    TEXELS,
    TEXELS,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  // A raw texture does not repeat unless told to: the whole sea would read one texel.
  tile.wrapU = Texture.WRAP_ADDRESSMODE;
  tile.wrapV = Texture.WRAP_ADDRESSMODE;
  return tile;
}
