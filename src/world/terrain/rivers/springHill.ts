import { smoothStep } from "../../blend";
import { TRACE_STEP, type RiverPoint } from "./traceRiver";

/** How far into the hill the channel runs past the cave mouth, in the dark. */
export const INTO_HILL = 8;
/** The hill behind a spring: how far back its middle is, how wide, how tall. */
const HILL_BACK = 18;
const HILL_RADIUS = 20;
const HILL_HEIGHT = 11;
/**
 * Over how many metres of height difference the hill blends into the slope it
 * stands on. Taking the plain higher of the two leaves a crease along the line
 * where they cross — a hard edge down the side of the hill.
 */
const BLEND = 3;

/**
 * Carries a river a few metres back into the hill it rises from.
 *
 * The drawn course starts at the cave mouth. The water has to go on into the
 * dark behind it, or the channel would end at the arch in a hard edge — which
 * is exactly the river that "just stops suddenly".
 */
export function reachIntoHill(river: readonly RiverPoint[]): {
  points: RiverPoint[];
  mouth: number;
} {
  const first = river[0]!;
  const steps = Math.round(INTO_HILL / TRACE_STEP);
  const inside: RiverPoint[] = [];
  for (let step = steps; step >= 1; step -= 1) {
    const back = step * TRACE_STEP;
    inside.push({
      ...first,
      x: first.x - first.flowX * back,
      z: first.z - first.flowZ * back,
      along: 0,
    });
  }
  return { points: [...inside, ...river], mouth: steps };
}

/** A hill raised behind a spring: where its middle is, and the ground it stands on. */
export type SpringHill = {
  readonly centreX: number;
  readonly centreZ: number;
  /** The ground at the cave mouth before the hill: the hill's height is above this. */
  readonly base: number;
};

/** Where the hill behind a spring stands, given the ground at its mouth. */
export function planSpringHill(mouth: RiverPoint, base: number): SpringHill {
  return {
    centreX: mouth.x - mouth.flowX * HILL_BACK,
    centreZ: mouth.z - mouth.flowZ * HILL_BACK,
    base,
  };
}

/**
 * The ground at one point once a rocky hill is raised behind a spring, so the
 * water has somewhere to come out of.
 *
 * Only ever raises, and only where the ground is lower than the hill would be:
 * a spring already set into a steep mountainside gets almost nothing, one on a
 * gentle slope gets a proper face to emerge from. Steep enough that the terrain
 * paints it as rock rather than turf.
 */
export function raiseForHill(height: number, hill: SpringHill, x: number, z: number): number {
  // Most of the island is nowhere near a spring; this skips the root for it.
  if (Math.abs(x - hill.centreX) >= HILL_RADIUS || Math.abs(z - hill.centreZ) >= HILL_RADIUS) {
    return height;
  }
  const away = Math.hypot(x - hill.centreX, z - hill.centreZ) / HILL_RADIUS;
  if (away >= 1) return height;
  const top = hill.base + HILL_HEIGHT * (1 - smoothStep(0.3, 1, away));
  return Math.fround(softMax(height, top, BLEND));
}

/**
 * The higher of two heights, with the join rounded off over `blend` metres.
 * Never lower than the plain maximum, so it still only ever raises the ground.
 */
function softMax(a: number, b: number, blend: number): number {
  const overlap = Math.max(blend - Math.abs(a - b), 0) / blend;
  return Math.max(a, b) + (overlap * overlap * overlap * blend) / 6;
}
