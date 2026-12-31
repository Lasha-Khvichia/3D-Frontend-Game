import type { Surface } from "../../world/GroundSurfaces";
import type { Deed } from "../deeds/deedRecipes";

/** Sounds heard one at a time. A take holds several of one in a row, and is cut into them. */
export type Single =
  Surface | Deed | "mud" | "stroke" | "splash" | "bird" | "creak" | "knock" | "crack" | "rumble";

/** Sounds that go on and on. A take is played round and round with no seam. */
export const LOOPING = [
  "drizzle",
  "downpour",
  "roof",
  "hail",
  "breeze",
  "gale",
  "leaves",
  "needles",
  "crickets",
  "fire",
  "underwater",
  "surf",
  "breakers",
  "plough",
  "rush",
  "rocket",
] as const;
export type Looping = (typeof LOOPING)[number];

export const isLooping = (what: string): what is Looping =>
  LOOPING.some((looping) => looping === what);

/** How a take is cut, all in seconds. */
export type CutRule = {
  /** The longest one sound may last. */
  readonly longest: number;
  /** None begins this soon after another began: a heel and a toe are one step. */
  readonly apart: number;
  /** The quiet there must be before one begins: a bird's notes are one call. */
  readonly quiet: number;
};

const STEP: CutRule = { longest: 0.45, apart: 0.28, quiet: 0 };
/** Longer than any take, so a peal of thunder is never cut in two. */
const WHOLE = 60;
const RULES: Partial<Record<string, CutRule>> = {
  // Loose ground gives way twice under one foot, and water falls back after it.
  snow: { longest: 0.6, apart: 0.5, quiet: 0.06 },
  sand: { longest: 0.45, apart: 0.45, quiet: 0.06 },
  water: { longest: 0.7, apart: 0.5, quiet: 0 },
  stroke: { longest: 0.9, apart: 1, quiet: 0.1 },
  splash: { longest: 1.8, apart: 1, quiet: 0.3 },
  bird: { longest: 2.6, apart: 0.7, quiet: 0.35 },
  creak: { longest: 2, apart: 0.6, quiet: 0.25 },
  knock: { longest: 0.6, apart: 0.3, quiet: 0.1 },
  crack: { longest: 14, apart: WHOLE, quiet: WHOLE },
  rumble: { longest: 16, apart: WHOLE, quiet: WHOLE },
  door: { longest: 2, apart: 1, quiet: 0.3 },
  shut: { longest: 1, apart: 0.7, quiet: 0.2 },
  shutter: { longest: 1, apart: 0.7, quiet: 0.2 },
  bar: { longest: 1.2, apart: 0.8, quiet: 0.25 },
  bolt: { longest: 0.7, apart: 0.5, quiet: 0.15 },
  douse: { longest: 1.8, apart: 1.2, quiet: 0.3 },
  kindle: { longest: 2, apart: 1.2, quiet: 0.3 },
  sword: { longest: 0.6, apart: 0.5, quiet: 0.15 },
  cut: { longest: 0.6, apart: 0.5, quiet: 0.15 },
  chop: { longest: 1.1, apart: 0.8, quiet: 0.2 },
  hoe: { longest: 0.9, apart: 0.7, quiet: 0.15 },
  scoop: { longest: 1, apart: 0.8, quiet: 0.15 },
  toss: { longest: 0.7, apart: 0.5, quiet: 0.15 },
  heap: { longest: 0.9, apart: 0.7, quiet: 0.2 },
  sow: { longest: 0.8, apart: 0.6, quiet: 0.15 },
  pour: { longest: 1.8, apart: 1.2, quiet: 0.3 },
  fill: { longest: 1.8, apart: 1.2, quiet: 0.3 },
  reap: { longest: 0.8, apart: 0.6, quiet: 0.15 },
  pull: { longest: 0.9, apart: 0.7, quiet: 0.2 },
  eat: { longest: 1.2, apart: 0.8, quiet: 0.25 },
  sleep: { longest: 1.8, apart: 1.2, quiet: 0.3 },
  mount: { longest: 1.1, apart: 0.6, quiet: 0.15 },
  thump: { longest: 0.9, apart: 0.7, quiet: 0.2 },
  ignite: { longest: 1.8, apart: 1.2, quiet: 0.3 },
  boom: { longest: 4, apart: 2, quiet: 0.5 },
  grunt: { longest: 1.4, apart: 0.6, quiet: 0.3 },
  squeal: { longest: 1.8, apart: 0.8, quiet: 0.3 },
  click: { longest: 0.2, apart: 0.25, quiet: 0.1 },
} satisfies Partial<Record<Single, CutRule>>;

export const cutRule = (what: string): CutRule => RULES[what] ?? STEP;
