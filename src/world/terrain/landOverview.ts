import { COARSE_SPACING, COARSE_STEP, coarseHeightAt, type CoarseGround } from "./coarseGround";
import type { HeightGrid } from "./HeightGrid";
import { GRID_SPACING } from "./terrainConstants";

/**
 * The whole land at once, for what reads all of it (the big map): the height
 * grid itself where every tile is held, as on today's island, and the coarse
 * 8 m ground on a bigger world, whose far tiles are never grown unless the
 * player goes there.
 */
export type LandOverview = {
  /** Metres between samples. */
  readonly spacing: number;
  /** Height grid samples from one sample to the next. */
  readonly step: number;
  readonly columns: number;
  readonly rows: number;
  /** The height at a sample, clamped to the edge. */
  height(column: number, row: number): number;
  /** The height at any point, between samples. */
  heightAt(x: number, z: number): number;
};

/** `coarse`: the grid's coarse ground (`HeightGrid.coarse`), once it has arrived. */
export function landOverview(grid: HeightGrid, coarse: CoarseGround): LandOverview {
  if (grid.holdsEveryTile) {
    return {
      spacing: GRID_SPACING,
      step: 1,
      columns: grid.columns,
      rows: grid.rows,
      height: (column, row) => grid.sample(column, row),
      heightAt: (x, z) => grid.heightAt(x, z),
    };
  }
  const { heights, columns, rows } = coarse;
  return {
    spacing: COARSE_SPACING,
    step: COARSE_STEP,
    columns,
    rows,
    height: (column, row) => {
      const c = Math.min(columns - 1, Math.max(0, column));
      const r = Math.min(rows - 1, Math.max(0, row));
      return heights[r * columns + c]!;
    },
    heightAt: (x, z) => coarseHeightAt(coarse, grid.extent, x, z),
  };
}
