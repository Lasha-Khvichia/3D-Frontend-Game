import { landOverview, type LandOverview } from "../terrain/landOverview";
import type { CoarseGround } from "../terrain/coarseGround";
import type { HeightGrid } from "../terrain/HeightGrid";
import { extentSpan } from "../terrain/gridExtent";
import { GRID_SPACING, SEA_LEVEL } from "../terrain/terrainConstants";
import { terrainColour } from "../terrain/terrainColour";
import { roadShareAt } from "../roads/roadField";
import { blendField } from "../map/sampleMapFields";
import { dotHousesAndTrees } from "./dotHousesAndTrees";
import { smoothStep } from "../blend";
import { woodShareAt } from "../forest/woodShare";

/** A forest from above, and where it stands: metres over the water, up a mountain, and rise per metre (`RoomForTree`). */
const CROWNS = [0.17, 0.27, 0.13] as const;
const CROWNS_OVER = 1.5;
const TREE_LINE = [54, 70] as const;
const TOO_STEEP = 0.55;

/** The most texels along a side, and the least metres one covers. */
const MOST_TEXELS = 2048;
const LEAST_METRES = 2;
/** Heights go into 16 bits from this one up, over this many metres: every peak, and the sea floor near the shore. */
export const RELIEF_LOWEST = -10;
export const RELIEF_RANGE = 400;
/** A slope of this much is the steepest the relief's bytes can say. */
export const RELIEF_STEEPEST = 2;
/** What the fourth byte says of water just over its bed: less the deeper it is. Land is 1. */
export const SHALLOWS = 0.6;
/** Metres of water over which the bed goes from plain to hidden. */
export const HIDES_IN = 2.5;

export type LandPicture = {
  /** The ground's own colours, and in the fourth byte how deep under water it is. */
  readonly colours: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly metresPerTexel: number;
  /** Slope along x and z, and the height in two bytes. */
  readonly relief: Uint8Array;
  readonly reliefWidth: number;
  readonly reliefHeight: number;
  readonly reliefSpacing: number;
  /** Metres above the sea of the highest ground. */
  readonly highest: number;
};

/**
 * The whole land as a flier sees it: its colours by the same rule as the
 * ground's own vertices (`terrainColour`), with the rivers, the roads, every
 * roof and every tree, and its relief. A row at a time, for `paintInSlices`.
 */
export function* paintLandPicture(
  grid: HeightGrid,
  coarse: CoarseGround,
): Generator<void, LandPicture, void> {
  const overview = landOverview(grid, coarse);
  const { extent } = grid;
  const { width: across, depth } = extentSpan(extent);
  const ground = yield* measureRelief(overview);
  const metresPerTexel = Math.max(LEAST_METRES, Math.max(across, depth) / MOST_TEXELS);
  const width = Math.floor(across / metresPerTexel);
  const height = Math.floor(depth / metresPerTexel);
  const colours = new Uint8Array(width * height * 4);
  const colour: number[] = [];
  for (let row = 0; row < height; row += 1) {
    const z = extent.originZ + (row + 0.5) * metresPerTexel;
    for (let column = 0; column < width; column += 1) {
      const x = extent.originX + (column + 0.5) * metresPerTexel;
      const top = overview.heightAt(x, z);
      const water = Math.max(SEA_LEVEL, grid.riverSurfaceAt(x, z));
      const gx = (x - extent.originX) / overview.spacing;
      const gz = (z - extent.originZ) / overview.spacing;
      const steepness = blendField(ground.steepness, overview.columns, overview.rows, gx, gz);
      const c = Math.round((x - extent.originX) / GRID_SPACING);
      const r = Math.round((z - extent.originZ) / GRID_SPACING);
      // The ground's own speckle (`createPatchMesh`), so its sand line wanders the same way.
      const speckle = Math.sin(c * 12.9898 + r * 78.233) * 0.5 + Math.sin(c * 3.1 - r * 2.3) * 0.5;
      colour.length = 0;
      // No forest floor: from up here the crowns are what is seen.
      terrainColour(top, water, steepness, speckle, 0, roadShareAt(x, z), colour);
      if (top > water + CROWNS_OVER && steepness < TOO_STEEP)
        coverWithCrowns(colour, x, z, top, speckle);
      const deep = water - top;
      const at = (row * width + column) * 4;
      for (let part = 0; part < 3; part += 1) colours[at + part] = colour[part]! * 255;
      colours[at + 3] = 255 * (deep > 0 ? SHALLOWS * Math.exp(-deep / HIDES_IN) : 1);
    }
    yield;
  }
  dotHousesAndTrees(colours, width, height, metresPerTexel, extent);
  return {
    colours,
    width,
    height,
    metresPerTexel,
    relief: ground.relief,
    reliefWidth: overview.columns,
    reliefHeight: overview.rows,
    reliefSpacing: overview.spacing,
    highest: ground.highest,
  };
}

/** Lays a forest's crowns over a texel, as much as they hide of the ground: a light wood leaves most of it open. */
function coverWithCrowns(
  colour: number[],
  x: number,
  z: number,
  top: number,
  speckle: number,
): void {
  const share = woodShareAt(x, z) * (1 - smoothStep(TREE_LINE[0], TREE_LINE[1], top));
  if (share <= 0) return;
  const hidden = Math.min(0.92, share ** 0.7 * (1 + speckle * 0.25));
  for (let part = 0; part < 3; part += 1)
    colour[part]! += (CROWNS[part]! * (1 + speckle * 0.18) - colour[part]!) * hidden;
}

/** The slope and the height at every overview sample, packed, and how steep each is. */
function* measureRelief(
  overview: LandOverview,
): Generator<void, { relief: Uint8Array; steepness: Float32Array; highest: number }, void> {
  const { columns, rows } = overview;
  const relief = new Uint8Array(columns * rows * 4);
  const steepness = new Float32Array(columns * rows);
  const span = 2 * overview.spacing;
  let highest = 0;
  const packed = (slope: number): number =>
    Math.round((Math.min(1, Math.max(-1, slope / RELIEF_STEEPEST)) * 0.5 + 0.5) * 255);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const top = overview.height(column, row);
      const riseX = (overview.height(column + 1, row) - overview.height(column - 1, row)) / span;
      const riseZ = (overview.height(column, row + 1) - overview.height(column, row - 1)) / span;
      highest = Math.max(highest, top);
      const at = row * columns + column;
      steepness[at] = Math.hypot(riseX, riseZ);
      const share = Math.min(1, Math.max(0, (top - RELIEF_LOWEST) / RELIEF_RANGE));
      const level = Math.round(share * 65535);
      relief[at * 4] = packed(riseX);
      relief[at * 4 + 1] = packed(riseZ);
      relief[at * 4 + 2] = level & 255;
      relief[at * 4 + 3] = level >> 8;
    }
    yield;
  }
  return { relief, steepness, highest };
}
