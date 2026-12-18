import { GRID_HALF_EXTENT, GRID_SPACING } from "./terrainConstants";

/**
 * Where a world's height grid lies: the place of its first sample, and how
 * many samples it runs along x and along z. Samples are always
 * `GRID_SPACING` apart, and every world's grid starts on the same 4 m
 * lattice, so the same place is the same sample in any of them.
 */
export type GridExtent = {
  readonly originX: number;
  readonly originZ: number;
  readonly columns: number;
  readonly rows: number;
};

/** Samples along each side of today's island: 769, from 1,536 m west and south of the middle to as far east and north. */
const ISLAND_SAMPLES = (GRID_HALF_EXTENT * 2) / GRID_SPACING + 1;

/** Today's island, centred on the middle of the map. */
export const ISLAND_EXTENT: GridExtent = {
  originX: -GRID_HALF_EXTENT,
  originZ: -GRID_HALF_EXTENT,
  columns: ISLAND_SAMPLES,
  rows: ISLAND_SAMPLES,
};

/** Metres from the grid's first sample to its last, along x and along z. */
export function extentSpan(extent: GridExtent): { width: number; depth: number } {
  return {
    width: (extent.columns - 1) * GRID_SPACING,
    depth: (extent.rows - 1) * GRID_SPACING,
  };
}
