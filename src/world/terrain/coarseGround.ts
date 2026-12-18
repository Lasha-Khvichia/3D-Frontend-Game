import { extentSpan, type GridExtent } from "./gridExtent";
import type { LandPlan } from "./shapeGround";
import { shapedHeightAt } from "./shapedHeightAt";
import { GRID_SPACING } from "./terrainConstants";

/** Grid samples from one coarse sample to the next: 8 m. */
export const COARSE_STEP = 2;
/** Metres between coarse samples. */
export const COARSE_SPACING = GRID_SPACING * COARSE_STEP;

/**
 * The whole world's ground at every second sample, 8 m apart, row by row
 * from the south-west corner: what reads the whole land at once (the
 * mountain shade, a big world's map) reads this, and never the fine tiles,
 * which only exist near the player.
 *
 * Every value is the fine grid's own sample at that place, to the bit.
 */
export type CoarseGround = {
  readonly heights: Float32Array;
  readonly columns: number;
  readonly rows: number;
};

/** Coarse samples along each side of a world's grid. */
export function coarseSize(extent: GridExtent): { columns: number; rows: number } {
  const { width, depth } = extentSpan(extent);
  return {
    columns: Math.floor(width / COARSE_SPACING) + 1,
    rows: Math.floor(depth / COARSE_SPACING) + 1,
  };
}

/** Grows coarse rows `fromRow` up to (not including) `toRow`. */
export function growCoarseRows(plan: LandPlan, fromRow: number, toRow: number): Float32Array {
  const { columns } = coarseSize(plan.extent);
  const heights = new Float32Array(columns * (toRow - fromRow));
  for (let row = fromRow; row < toRow; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      heights[(row - fromRow) * columns + column] = shapedHeightAt(
        plan,
        column * COARSE_STEP,
        row * COARSE_STEP,
      );
    }
  }
  return heights;
}

/** The coarse ground at a point, read straight-line between its four samples. */
export function coarseHeightAt(
  coarse: CoarseGround,
  extent: GridExtent,
  x: number,
  z: number,
): number {
  const { heights, columns, rows } = coarse;
  const gx = Math.min(columns - 1, Math.max(0, (x - extent.originX) / COARSE_SPACING));
  const gz = Math.min(rows - 1, Math.max(0, (z - extent.originZ) / COARSE_SPACING));
  const c = Math.min(columns - 2, Math.floor(gx));
  const r = Math.min(rows - 2, Math.floor(gz));
  const fx = gx - c;
  const fz = gz - r;
  const at = r * columns + c;
  const low = heights[at]! + (heights[at + 1]! - heights[at]!) * fx;
  const high = heights[at + columns]! + (heights[at + columns + 1]! - heights[at + columns]!) * fx;
  return low + (high - low) * fz;
}
