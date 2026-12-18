import { shapeSample, type LandPlan, type ShapedSample } from "./shapeGround";
import type { RawGround } from "./smoothHighGround";
import { GRID_SPACING } from "./terrainConstants";
import { terrainHeightAt } from "./terrainHeight";

/** A tile is this power of two samples on a side: 128 samples 4 m apart is 512 m. */
export const TILE_SHIFT = 7;
export const TILE_SAMPLES = 1 << TILE_SHIFT;
/** A sample's place within its tile, from its column or row. */
export const TILE_MASK = TILE_SAMPLES - 1;

/** Tiles along each side of a grid this many samples across and down. */
export function tileCounts(extent: { readonly columns: number; readonly rows: number }): {
  tilesAcross: number;
  tilesDown: number;
} {
  return {
    tilesAcross: Math.ceil(extent.columns / TILE_SAMPLES),
    tilesDown: Math.ceil(extent.rows / TILE_SAMPLES),
  };
}

/**
 * One square of the height grid: the finished ground at every sample in it,
 * and the river water standing over each, if any river comes near at all.
 *
 * Both are laid out row by row, `TILE_SAMPLES` to a row, even in the tiles at
 * the grid's far edges, which hold fewer samples: one layout lets the grid
 * find any sample with two shifts and a mask, the hottest read in the game.
 */
export type GroundTile = {
  readonly heights: Float32Array;
  /** River surface per sample, minus infinity where none; null if no river touches the tile. */
  readonly rivers: Float32Array | null;
};

/**
 * Builds one tile of the height grid from the land's plan: grows the ground
 * one sample wider than the tile on every side (the smoothing reads its
 * neighbours), then shapes every sample in turn.
 *
 * A pure function of the plan and the tile's place, so a tile dropped and
 * built again comes back identical, to the bit.
 */
export function buildGroundTile(tileColumn: number, tileRow: number, plan: LandPlan): GroundTile {
  const { originX, originZ, columns, rows } = plan.extent;
  const column = tileColumn * TILE_SAMPLES;
  const row = tileRow * TILE_SAMPLES;
  const width = Math.min(TILE_SAMPLES, columns - column);
  const depth = Math.min(TILE_SAMPLES, rows - row);

  const left = Math.max(0, column - 1);
  const top = Math.max(0, row - 1);
  const span = Math.min(columns - 1, column + width) - left + 1;
  const tall = Math.min(rows - 1, row + depth) - top + 1;
  const grown = new Float32Array(span * tall);
  for (let r = 0; r < tall; r += 1) {
    const z = (top + r) * GRID_SPACING + originZ;
    for (let c = 0; c < span; c += 1) {
      grown[r * span + c] = terrainHeightAt((left + c) * GRID_SPACING + originX, z, plan.painted);
    }
  }
  const raw: RawGround = (c, r) => {
    const clampedC = Math.min(columns - 1, Math.max(0, c));
    const clampedR = Math.min(rows - 1, Math.max(0, r));
    return grown[(clampedR - top) * span + (clampedC - left)] ?? 0;
  };

  const heights = new Float32Array(TILE_SAMPLES * TILE_SAMPLES);
  let rivers: Float32Array | null = null;
  const sample: ShapedSample = { height: 0, river: -Infinity };
  for (let r = 0; r < depth; r += 1) {
    for (let c = 0; c < width; c += 1) {
      shapeSample(column + c, row + r, raw, plan, sample);
      heights[(r << TILE_SHIFT) | c] = sample.height;
      if (sample.river === -Infinity) continue;
      rivers ??= new Float32Array(TILE_SAMPLES * TILE_SAMPLES).fill(-Infinity);
      rivers[(r << TILE_SHIFT) | c] = sample.river;
    }
  }
  return { heights, rivers };
}
