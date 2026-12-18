import { shapeSample, type LandPlan, type ShapedSample } from "./shapeGround";
import { GRID_SPACING } from "./terrainConstants";
import { terrainHeightAt } from "./terrainHeight";

const shaped: ShapedSample = { height: 0, river: -Infinity };

/**
 * The finished height at one sample of the grid, worked out on its own,
 * without growing the tile round it.
 *
 * The same arithmetic a tile does (`buildGroundTile`): the grown ground at
 * the sample and, on high ground, its eight neighbours, each clamped to the
 * grid's edge and stored as a 32-bit float, then every shaping step. So the
 * same number, to the bit.
 */
export function shapedHeightAt(plan: LandPlan, column: number, row: number): number {
  const { originX, originZ, columns, rows } = plan.extent;
  const raw = (c: number, r: number): number => {
    const clampedC = Math.min(columns - 1, Math.max(0, c));
    const clampedR = Math.min(rows - 1, Math.max(0, r));
    return Math.fround(
      terrainHeightAt(
        clampedC * GRID_SPACING + originX,
        clampedR * GRID_SPACING + originZ,
        plan.painted,
      ),
    );
  };
  shapeSample(column, row, raw, plan, shaped);
  return Math.fround(shaped.height);
}
