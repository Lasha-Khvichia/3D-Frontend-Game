import { clamp01 } from "../../world/blend";

/** Metres a second flying level in still, dry air: a horse's gallop. */
const GALLOP = 13;
/** How much of that a dive straight down adds, and a climb straight up costs. */
const DIVE_GAINS = 0.9;
const CLIMB_COSTS = 0.4;
/** Metres a second backwards, holding S. */
const BACKWARDS = 4;
/** Whatever the travel setting says: past this the ground ahead is not built in time. */
const FASTEST = 40;

/** How quickly the pace comes to what is asked, per second. */
const GATHERS = 1.1;
const BRAKES = 2.2;
/** Slow on purpose: the speed of a dive is kept for a while after it. */
const RUNS_OUT = 0.4;
const COASTS = 0.7;

/** Metres above the ground or water at which the broom starts to tire, and the height more that stops it. */
const CEILING = 220;
const CEILING_FADE = 30;
/** Metres a second it can still climb as it starts to tire, and at most sinks when far too high. */
const CLIMBS = 8;
const SINKS = 3;

/** The pace asked for along the look, metres a second. Pitch is positive looking down. `drag` is the share rain takes. */
export function paceAsked(forward: number, pitch: number, scale: number, drag: number): number {
  if (forward === 0) return 0;
  if (forward < 0) return -BACKWARDS;
  const steep = Math.sin(pitch);
  const share = 1 + steep * (steep > 0 ? DIVE_GAINS : CLIMB_COSTS);
  return Math.min(FASTEST, GALLOP * share * scale) * (1 - drag);
}

/** How quickly the pace goes there, per second. */
export function paceEase(forward: number, asked: number, pace: number): number {
  if (forward < 0) return BRAKES;
  if (forward === 0) return COASTS;
  return asked > pace ? GATHERS : RUNS_OUT;
}

/** The fastest it can rise with this much air under it, metres a second: less and less, then it sinks. */
export function climbLeft(clearance: number): number {
  if (clearance < CEILING) return Infinity;
  return Math.max(-SINKS, CLIMBS * (1 - (clearance - CEILING) / CEILING_FADE));
}

/** How fast it feels, 0 to 1: nothing up to a trot, all of it in a steep dive. */
export function rushOf(speed: number): number {
  return clamp01((speed - 6) / 20);
}
