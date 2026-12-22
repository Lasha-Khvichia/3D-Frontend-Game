import type { Hit, Tone } from "../footsteps/playHit";
import type { Call } from "./playCall";

/** What is done in the world and heard once: by the player's hands, a door, or a boar. */
export type Deed =
  | "door"
  | "shut"
  | "shutter"
  | "bar"
  | "bolt"
  | "sword"
  | "cut"
  | "hoe"
  | "scoop"
  | "toss"
  | "heap"
  | "grunt"
  | "squeal"
  | "click";

export type DeedRecipe = {
  /** How loud it is at arm's length: LUFS over its loudest 0.4 s. A walking step is about -35. */
  readonly loud: number;
  /** What brings the made sound to that. Measured, never judged by its peak. */
  readonly made: number;
  /** Metres at which it can no longer be heard. */
  readonly reach: number;
  readonly hits?: readonly Hit[];
  readonly tones?: readonly (Tone & { readonly delay: number })[];
  /** Many tiny hits at random moments: loose earth, or a crunch of snow. */
  readonly grains?: { readonly count: number; readonly over: number; readonly hit: Hit };
  /** Wood rubbing on wood: how long, how many rubs a second, and how loud against the rest. */
  readonly creak?: { readonly lasts: number; readonly from: number; readonly share: number };
  readonly call?: Call;
};

const hit = (
  filter: BiquadFilterType,
  frequency: number,
  q: number,
  delay: number,
  attack: number,
  decay: number,
  gain: number,
  sweepTo = 0,
): Hit => ({ filter, frequency, q, delay, attack, decay, gain, sweepTo });

const GRAIN = hit("bandpass", 2300, 1.6, 0, 0.002, 0.03, 0.6);

/**
 * Each deed as a few sounds laid together, for when it has no recording. A
 * door creaks as it opens and knocks as it shuts; a bar slides and lands; a
 * sword is air pushed aside, higher as it speeds up; snow crunches in grains.
 */
export const DEED_RECIPES: Readonly<Record<Deed, DeedRecipe>> = {
  door: {
    loud: -33,
    made: 0.66,
    reach: 16,
    hits: [
      hit("bandpass", 1500, 2, 0, 0.002, 0.04, 0.7),
      hit("bandpass", 700, 2, 0.05, 0.003, 0.06, 0.4),
    ],
    creak: { lasts: 0.6, from: 42, share: 0.9 },
  },
  shut: {
    loud: -29,
    made: 0.7,
    reach: 24,
    hits: [
      hit("lowpass", 700, 1, 0, 0.002, 0.13, 1),
      hit("bandpass", 1700, 2.5, 0.03, 0.002, 0.04, 0.35),
    ],
    tones: [{ delay: 0, from: 115, to: 62, decay: 0.2, gain: 0.7 }],
  },
  shutter: {
    loud: -33,
    made: 1,
    reach: 16,
    hits: [
      hit("bandpass", 950, 2.2, 0.12, 0.002, 0.07, 1),
      hit("bandpass", 1250, 2.2, 0.17, 0.002, 0.05, 0.6),
    ],
    tones: [{ delay: 0.12, from: 230, to: 150, decay: 0.08, gain: 0.3 }],
    creak: { lasts: 0.22, from: 70, share: 0.5 },
  },
  bar: {
    loud: -31,
    made: 0.75,
    reach: 14,
    hits: [
      hit("bandpass", 850, 0.9, 0, 0.12, 0.2, 0.35, 600),
      hit("bandpass", 520, 1.8, 0.32, 0.002, 0.1, 1),
    ],
    tones: [{ delay: 0.32, from: 170, to: 95, decay: 0.12, gain: 0.6 }],
  },
  bolt: {
    loud: -35,
    made: 0.51,
    reach: 10,
    hits: [
      hit("bandpass", 2100, 1.2, 0, 0.03, 0.06, 0.3),
      hit("highpass", 3200, 0.8, 0.09, 0.001, 0.025, 0.8),
    ],
    tones: [
      { delay: 0.09, from: 2650, to: 2600, decay: 0.07, gain: 0.08 },
      { delay: 0.09, from: 1430, to: 1400, decay: 0.05, gain: 0.1 },
    ],
  },
  sword: {
    loud: -34,
    made: 0.56,
    reach: 20,
    hits: [
      hit("bandpass", 420, 1.4, 0, 0.13, 0.05, 0.8, 1900),
      hit("bandpass", 1900, 1.2, 0.13, 0.015, 0.17, 0.8, 380),
    ],
  },
  cut: {
    loud: -29,
    made: 0.92,
    reach: 20,
    hits: [
      hit("bandpass", 1300, 0.9, 0, 0.002, 0.07, 0.8, 500),
      hit("lowpass", 520, 0.8, 0.004, 0.003, 0.12, 1),
    ],
    tones: [{ delay: 0, from: 140, to: 55, decay: 0.13, gain: 0.6 }],
  },
  hoe: {
    loud: -31,
    made: 0.72,
    reach: 20,
    hits: [
      hit("lowpass", 850, 0.8, 0, 0.003, 0.1, 1),
      hit("bandpass", 1500, 0.8, 0.09, 0.05, 0.16, 0.35, 700),
    ],
    tones: [{ delay: 0, from: 125, to: 58, decay: 0.1, gain: 0.6 }],
    grains: { count: 12, over: 0.32, hit: GRAIN },
  },
  scoop: {
    loud: -33,
    made: 0.56,
    reach: 20,
    hits: [hit("bandpass", 1500, 0.6, 0, 0.09, 0.22, 0.55, 850)],
    grains: { count: 26, over: 0.28, hit: hit("bandpass", 2700, 1.5, 0, 0.002, 0.024, 0.7) },
  },
  toss: {
    loud: -38,
    made: 0.5,
    reach: 20,
    hits: [hit("bandpass", 620, 0.8, 0, 0.1, 0.2, 0.7, 1100)],
  },
  heap: {
    loud: -32,
    made: 1.4,
    reach: 26,
    hits: [hit("lowpass", 560, 0.7, 0, 0.012, 0.17, 1)],
    grains: { count: 18, over: 0.3, hit: hit("bandpass", 2100, 1.2, 0, 0.002, 0.03, 0.35) },
  },
  grunt: {
    loud: -28,
    made: 1.1,
    reach: 45,
    call: {
      from: 82,
      top: 104,
      to: 62,
      lasts: 0.2,
      rough: 27,
      deep: 0.8,
      mouth: [
        [310, 3, 1],
        [760, 4, 0.6],
        [1900, 3, 0.16],
      ],
      most: 3,
    },
  },
  squeal: {
    loud: -24,
    made: 0.4,
    reach: 60,
    call: {
      from: 520,
      top: 1080,
      to: 430,
      lasts: 0.55,
      rough: 46,
      deep: 0.55,
      mouth: [
        [1150, 2, 1],
        [2500, 3, 0.7],
        [3900, 3, 0.25],
      ],
      most: 1,
    },
  },
  click: {
    loud: -38,
    made: 0.9,
    reach: 1,
    hits: [hit("bandpass", 2300, 1.6, 0, 0.001, 0.022, 0.8)],
    tones: [{ delay: 0, from: 420, to: 290, decay: 0.035, gain: 0.35 }],
  },
};
