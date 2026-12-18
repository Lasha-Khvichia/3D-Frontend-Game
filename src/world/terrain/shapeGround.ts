import { carvedHeight, riverLevel } from "./rivers/carveRiver";
import { nearestPoint, type PlannedRiver, type RiverHit } from "./rivers/plannedRiver";
import { raiseForHill, type SpringHill } from "./rivers/springHill";
import { smoothedHeight, type RawGround } from "./smoothHighGround";
import { sampleX, sampleZ } from "./GridSurface";

/**
 * Everything decided about the island before any of its ground is kept: the
 * hills raised behind the springs, and the rivers cut from them to the sea.
 * Small, and enough to work out any sample of the ground on its own.
 */
export type LandPlan = {
  readonly hills: readonly SpringHill[];
  readonly rivers: readonly PlannedRiver[];
};

/** One sample of the finished ground: its height, and the river's water over it, if any. */
export type ShapedSample = { height: number; river: number };

const hit: RiverHit = { index: -1, distance: Infinity };

/**
 * Works out one sample of the ground, in the order the island is shaped:
 * the high ground smoothed, then each spring's hill raised, then each river's
 * channel cut, earliest river first. Each step reads only the sample itself
 * and the plan, so a tile of ground can be built without its neighbours, and
 * always comes out the same.
 *
 * Heights are rounded to 32 bits after every step, as they were when the
 * whole island sat in one array, so the ground is the same to the last bit.
 */
export function shapeSample(
  column: number,
  row: number,
  raw: RawGround,
  plan: LandPlan,
  out: ShapedSample,
): void {
  const x = sampleX(column);
  const z = sampleZ(row);
  let height = smoothedHeight(raw, column, row);
  for (const hill of plan.hills) height = raiseForHill(height, hill, x, z);
  let river = -Infinity;
  for (const planned of plan.rivers) {
    if (!nearestPoint(planned, x, z, hit)) continue;
    height = carvedHeight(height, planned, hit);
    // Where two rivers' shores meet, the higher water stands.
    const level = riverLevel(planned, hit);
    if (level > river) river = Math.fround(level);
  }
  out.height = height;
  out.river = river;
}
