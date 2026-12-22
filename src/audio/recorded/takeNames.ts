import type { Surface } from "../../world/GroundSurfaces";

/** Sounds heard one at a time. A take holds several of one in a row, and is cut into them. */
export type Single =
  Surface | "mud" | "stroke" | "splash" | "bird" | "creak" | "knock" | "crack" | "rumble";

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
} satisfies Partial<Record<Single, CutRule>>;

export const cutRule = (what: string): CutRule => RULES[what] ?? STEP;
