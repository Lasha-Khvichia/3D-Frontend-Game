import type { HeightGrid } from "../HeightGrid";
import { PATCH_CELLS } from "./patchSizes";
import { TerrainPatch } from "./TerrainPatch";

/**
 * Grows a patch and every patch below it, finest first, pausing before each
 * one: the caller decides how many to build at a time, so a root of 85
 * patches can be spread over several steps or built all at once.
 */
export function* growPatch(
  grid: HeightGrid,
  level: number,
  column: number,
  row: number,
): Generator<void, TerrainPatch, void> {
  let children: TerrainPatch[] | null = null;
  if (level > 0) {
    const half = (PATCH_CELLS << level) / 2;
    children = [];
    for (let quarter = 0; quarter < 4; quarter += 1) {
      const across = column + (quarter % 2) * half;
      const down = row + Math.floor(quarter / 2) * half;
      children.push(yield* growPatch(grid, level - 1, across, down));
    }
  }
  yield;
  return new TerrainPatch(grid, level, column, row, children);
}

/** Runs a growth to its end at once. */
export function grownAtOnce(growth: Generator<void, TerrainPatch, void>): TerrainPatch {
  for (;;) {
    const next = growth.next();
    if (next.done) return next.value;
  }
}
