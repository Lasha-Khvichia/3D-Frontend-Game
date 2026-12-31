import { smoothStep } from "../blend";
import { woodShareAt } from "./woodShare";

/** How closely trees have to stand before the ground under them changes, and where it is wholly forest floor. */
const FLOOR = [0.16, 0.8] as const;
/** The forests thin out towards this height, and nothing of them is left on the ground above it. */
const HIGHEST = [54, 70] as const;

/**
 * How much of a forest's floor lies at a place, 0 for open meadow to 1 under
 * a closed roof of leaves, where the ground is brown litter and little grass
 * grows. The ground's colour, the grass and the maps all ask here.
 *
 * The shadow maps alone do not do it: they reach only so far, and the sky's
 * light, which they know nothing of, is what a closed canopy keeps out.
 */
export function forestFloorAt(x: number, z: number, height: number): number {
  const share = woodShareAt(x, z);
  if (share <= FLOOR[0]) return 0;
  return smoothStep(FLOOR[0], FLOOR[1], share) * (1 - smoothStep(HIGHEST[0], HIGHEST[1], height));
}
