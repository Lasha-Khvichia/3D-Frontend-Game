import { clamp01 } from "../../world/blend";

/** How hard the broom is ridden: as it flies by itself, with Alt held, and lit like a rocket. */
export type Gear = "plain" | "fast" | "rocket";

type GearPace = {
  /** Metres a second flying level in still, dry air. */
  readonly level: number;
  /** Metres a second it never goes over, in a dive or whatever the travel setting says. */
  readonly most: number;
  /** How quickly the pace comes up to what is asked, per second. */
  readonly gathers: number;
  /** Metres a second sideways with A and D, up with Space and down with Shift. */
  readonly drift: number;
};

/** A horse's gallop, three times that, and the speed of sound. */
const GEARS: Readonly<Record<Gear, GearPace>> = {
  plain: { level: 13, most: 40, gathers: 1.1, drift: 6 },
  fast: { level: 40, most: 60, gathers: 1.6, drift: 15 },
  rocket: { level: 340, most: 340, gathers: 0.9, drift: 15 },
};

/** How much of its level pace a dive straight down adds, and a climb straight up costs. */
const DIVE_GAINS = 0.9;
const CLIMB_COSTS = 0.4;
/** Metres a second backwards, holding S. */
const BACKWARDS = 4;

const BRAKES = 2.2;
/** Per second, slow on purpose: the speed of a dive is kept for a while after it. */
const RUNS_OUT = 0.4;
/** Over this many metres a second the air itself brakes it, this quickly. */
const AIR_BRAKES_OVER = 60;
const AIR_BRAKES = 1.6;
const COASTS = 0.7;

/** Metres above the sea at which the air grows too thin to climb in, and the height more that stops it: over every cloud. */
export const CEILING = 4200;
const CEILING_FADE = 60;
/** Metres a second it can still climb as it starts to tire, and at most sinks when far too high. */
const CLIMBS = 8;
const SINKS = 3;
/** Metres a second more it may climb for every metre still under that height, or a rocket shoots far past it. */
const EASES_UP = 1.5;

/** Metres a second over which the rocket is felt, and at which it is felt in full. */
const THRUST_FROM = 40;
const THRUST_FULL = 320;

/** The pace asked for along the look, metres a second. Pitch is positive looking down. `drag` is the share rain takes, though never from a rocket. */
export function paceAsked(
  gear: Gear,
  forward: number,
  pitch: number,
  scale: number,
  drag: number,
): number {
  if (forward < 0) return -BACKWARDS;
  // A rocket burns by itself, with no key held for it.
  if (forward === 0 && gear !== "rocket") return 0;
  const steep = Math.sin(pitch);
  const share = 1 + steep * (steep > 0 ? DIVE_GAINS : CLIMB_COSTS);
  const { level, most } = GEARS[gear];
  const pace = Math.min(most, level * share * scale);
  return gear === "rocket" ? pace : pace * (1 - drag);
}

/** How quickly the pace goes there, per second. */
export function paceEase(gear: Gear, forward: number, asked: number, pace: number): number {
  if (forward < 0) return BRAKES;
  if (asked > pace) return GEARS[gear].gathers;
  if (pace > AIR_BRAKES_OVER) return AIR_BRAKES;
  return forward === 0 ? COASTS : RUNS_OUT;
}

/** Metres a second sideways, up and down in this gear. */
export function driftOf(gear: Gear): number {
  return GEARS[gear].drift;
}

/** The fastest it can rise this high above the sea, metres a second: less and less, then it sinks. */
export function climbLeft(altitude: number): number {
  if (altitude < CEILING) return CLIMBS + (CEILING - altitude) * EASES_UP;
  return Math.max(-SINKS, CLIMBS * (1 - (altitude - CEILING) / CEILING_FADE));
}

/** How fast it feels, 0 to 1: nothing up to a trot, all of it in a steep dive. */
export function rushOf(speed: number): number {
  return clamp01((speed - 6) / 20);
}

/** What the rocket adds to that, 0 to 1: nothing up to the fastest a broom flies by itself. */
export function thrustOf(speed: number): number {
  return clamp01((speed - THRUST_FROM) / (THRUST_FULL - THRUST_FROM)) ** 0.7;
}
