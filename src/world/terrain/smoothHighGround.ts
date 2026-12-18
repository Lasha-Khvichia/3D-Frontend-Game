import { lerp, smoothStep } from "../blend";

/** Ground below this is left exactly as grown. */
const FROM_HEIGHT = 40;
/** Over the next thirty metres up, the smoothing fades in to full strength. */
const FADE = 30;

/** The grown ground at a sample, clamped to the grid's edge, as stored: a 32-bit float. */
export type RawGround = (column: number, row: number) => number;

/**
 * Takes the teeth off the mountain ridges, one sample at a time.
 *
 * Ridged noise folds into sharp crests, and a sharp crest sampled every four
 * metres comes out as a row of spikes along the skyline. A three-by-three
 * average of the grown ground rounds them off.
 *
 * Only on high ground. The beach profile, the level ground under every
 * settlement and the gentle hills are left exactly as they were grown, so
 * nothing a house or a river depends on moves.
 *
 * Reads only grown heights, never smoothed ones, so any sample can be worked
 * out on its own, in any tile, in any order.
 */
export function smoothedHeight(raw: RawGround, column: number, row: number): number {
  const height = raw(column, row);
  if (height < FROM_HEIGHT) return height;
  let sum = 0;
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) sum += raw(column + dc, row + dr);
  }
  const share = smoothStep(FROM_HEIGHT, FROM_HEIGHT + FADE, height);
  return Math.fround(lerp(height, sum / 9, share));
}
