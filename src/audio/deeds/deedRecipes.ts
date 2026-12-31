import type { Hit, Tone } from "../footsteps/playHit";
import type { Call } from "./playCall";

/** What is done in the world and heard once: by the player's hands, a door, or a boar. */
export type Deed =
  | "door"
  | "shut"
  | "shutter"
  | "bar"
  | "bolt"
  | "douse"
  | "kindle"
  | "sword"
  | "cut"
  | "chop"
  | "hoe"
  | "scoop"
  | "toss"
  | "heap"
  | "sow"
  | "pour"
  | "fill"
  | "reap"
  | "pull"
  | "eat"
  | "sleep"
  | "mount"
  | "thump"
  | "ignite"
  | "boom"
  | "grunt"
  | "squeal"
  | "click";

export type DeedRecipe = {
  /** How loud it is at arm's length: LUFS over its loudest 0.4 s. A walking step is about -35. */
  readonly loud: number;
  /** What brings the made sound to that. Measured, never judged by its peak. */
  readonly made: number;
  /** What brings its recording to that, measured too. Until there is one, `DeedSound` guesses. */
  readonly recorded?: number;
  /** Metres at which it can no longer be heard. */
  readonly reach: number;
  readonly hits?: readonly Hit[];
  readonly tones?: readonly (Tone & { readonly delay: number })[];
  /** Many tiny hits at random moments: loose earth, or a crunch of snow. */
  readonly grains?: { readonly count: number; readonly over: number; readonly hit: Hit };
  /** Wood rubbing on wood: how long, how many ticks a second (under 25), and how loud against the rest. */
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
    made: 2.4,
    recorded: 0.41,
    reach: 16,
    hits: [
      // The latch lifts, iron on iron, and the leaf comes away from its frame.
      hit("bandpass", 2600, 3, 0, 0.001, 0.018, 0.35),
      hit("bandpass", 1450, 4, 0.035, 0.001, 0.03, 0.4),
      hit("bandpass", 420, 2, 0.07, 0.004, 0.07, 0.9),
      hit("lowpass", 200, 0.8, 0.07, 0.006, 0.1, 0.9),
    ],
    creak: { lasts: 0.5, from: 19, share: 1 },
  },
  shut: {
    loud: -29,
    made: 2,
    recorded: 0.72,
    reach: 24,
    hits: [
      // Oak against oak: a low thud, the boards ringing, then the latch drops.
      hit("lowpass", 260, 0.9, 0, 0.004, 0.34, 1),
      hit("bandpass", 230, 3, 0, 0.004, 0.5, 1.2),
      hit("bandpass", 560, 3, 0, 0.002, 0.26, 1),
      hit("bandpass", 1300, 2, 0, 0.001, 0.03, 0.4),
      hit("bandpass", 2400, 4, 0.075, 0.001, 0.02, 0.25),
      hit("bandpass", 1700, 4, 0.1, 0.001, 0.02, 0.15),
    ],
  },
  shutter: {
    loud: -33,
    made: 2.6,
    reach: 16,
    hits: [
      hit("bandpass", 480, 3, 0.2, 0.002, 0.16, 1.2),
      hit("bandpass", 1150, 3, 0.2, 0.001, 0.035, 0.6),
      hit("bandpass", 560, 3, 0.27, 0.002, 0.12, 0.7),
      hit("bandpass", 1300, 3, 0.27, 0.001, 0.025, 0.35),
    ],
    creak: { lasts: 0.2, from: 22, share: 0.5 },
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
  douse: {
    loud: -32,
    made: 0.11,
    recorded: 0.32,
    reach: 12,
    hits: [
      // Water on embers: a hiss that starts at once and sinks away.
      hit("highpass", 2600, 0.7, 0, 0.02, 1.5, 0.8),
      hit("bandpass", 900, 0.8, 0, 0.03, 0.8, 0.5, 400),
    ],
    grains: { count: 14, over: 0.7, hit: hit("bandpass", 1500, 3, 0, 0.001, 0.02, 0.5) },
  },
  kindle: {
    loud: -33,
    made: 0.5,
    reach: 12,
    hits: [
      // Flint on steel, then the kindling takes with a soft rush of air.
      hit("highpass", 3400, 1.2, 0, 0.001, 0.05, 0.4),
      hit("lowpass", 420, 0.7, 0.18, 0.35, 0.8, 1),
      hit("bandpass", 1100, 0.7, 0.2, 0.3, 0.7, 0.25),
    ],
    grains: { count: 16, over: 1.1, hit: hit("bandpass", 1900, 3, 0.15, 0.001, 0.02, 0.6) },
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
  chop: {
    loud: -27,
    made: 1.07,
    reach: 75,
    hits: [
      // The blade in the wood, the log tearing open, and the block under it.
      hit("bandpass", 1900, 1.4, 0, 0.0008, 0.022, 0.9),
      hit("bandpass", 780, 2.2, 0.002, 0.001, 0.07, 1.1, 520),
      hit("lowpass", 210, 0.9, 0.003, 0.002, 0.15, 1.1),
      // The two halves coming down on either side.
      hit("bandpass", 460, 2.6, 0.42, 0.002, 0.06, 0.32),
      hit("bandpass", 390, 2.6, 0.53, 0.002, 0.07, 0.24),
    ],
    tones: [{ delay: 0.002, from: 190, to: 95, decay: 0.09, gain: 0.55 }],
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
  sow: {
    loud: -38,
    made: 0.73,
    reach: 10,
    // A handful let go over loose earth: many light grains, no two together.
    grains: { count: 24, over: 0.42, hit: hit("bandpass", 3400, 1.8, 0, 0.001, 0.016, 0.6) },
    hits: [hit("bandpass", 1500, 0.7, 0, 0.06, 0.16, 0.12)],
  },
  pour: {
    loud: -34,
    made: 0.49,
    reach: 14,
    hits: [
      // Water leaving the lip, then soaking into earth: bright, then dull.
      hit("bandpass", 1500, 0.8, 0, 0.09, 0.5, 0.6, 700),
      hit("lowpass", 520, 0.7, 0.08, 0.12, 0.6, 0.5),
    ],
    grains: { count: 26, over: 0.75, hit: hit("bandpass", 1150, 5, 0, 0.002, 0.028, 0.7) },
  },
  fill: {
    loud: -32,
    made: 1.1,
    reach: 16,
    hits: [
      // The bucket goes under with a gulp, and the note climbs as it fills.
      hit("lowpass", 480, 0.9, 0, 0.01, 0.2, 0.9),
      hit("bandpass", 420, 1.6, 0.12, 0.1, 0.75, 0.8, 1050),
    ],
    grains: { count: 20, over: 0.9, hit: hit("bandpass", 900, 6, 0.1, 0.002, 0.035, 0.7) },
  },
  reap: {
    loud: -32,
    made: 0.49,
    reach: 18,
    hits: [
      // The hook drawn through dry stems, and the cut straw falling over.
      hit("bandpass", 1900, 0.9, 0, 0.05, 0.1, 0.9, 4200),
      hit("bandpass", 1300, 0.7, 0.16, 0.05, 0.22, 0.3, 800),
    ],
    grains: { count: 22, over: 0.4, hit: hit("bandpass", 2900, 2, 0.05, 0.001, 0.02, 0.55) },
  },
  pull: {
    loud: -33,
    made: 0.7,
    reach: 14,
    hits: [
      // Leaves gathered in the fist, then the root coming out of the soil.
      hit("bandpass", 2300, 0.8, 0, 0.05, 0.09, 0.35),
      hit("lowpass", 640, 0.9, 0.17, 0.004, 0.1, 1),
    ],
    tones: [{ delay: 0.17, from: 95, to: 170, decay: 0.07, gain: 0.5 }],
    grains: { count: 12, over: 0.3, hit: hit("bandpass", 1900, 1.6, 0.18, 0.002, 0.03, 0.5) },
  },
  eat: {
    loud: -36,
    made: 0.89,
    reach: 6,
    // Three bites, each duller than the last.
    hits: [
      hit("bandpass", 1700, 1.2, 0, 0.002, 0.05, 1),
      hit("bandpass", 1350, 1.2, 0.27, 0.004, 0.055, 0.7),
      hit("bandpass", 1050, 1.1, 0.53, 0.005, 0.06, 0.5),
    ],
    grains: { count: 14, over: 0.6, hit: hit("bandpass", 2400, 2, 0, 0.001, 0.014, 0.4) },
  },
  sleep: {
    loud: -38,
    made: 0.31,
    reach: 8,
    hits: [
      // Wool drawn up, and the ropes under the mattress taking the weight.
      hit("bandpass", 900, 0.6, 0, 0.16, 0.32, 0.7, 520),
      hit("bandpass", 700, 0.6, 0.42, 0.12, 0.34, 0.5, 420),
      hit("lowpass", 240, 0.8, 0.3, 0.03, 0.2, 0.7),
    ],
  },
  mount: {
    loud: -33,
    made: 0.33,
    recorded: 0.17,
    reach: 14,
    hits: [
      // Air gathered under the twigs, then let go upwards.
      hit("bandpass", 380, 0.8, 0, 0.22, 0.3, 1, 1300),
      hit("bandpass", 1500, 0.7, 0.16, 0.12, 0.34, 0.35, 2800),
    ],
    grains: { count: 26, over: 0.45, hit: hit("bandpass", 3100, 2.2, 0.05, 0.001, 0.018, 0.35) },
  },
  thump: {
    loud: -27,
    made: 0.65,
    recorded: 0.5,
    reach: 24,
    hits: [
      // A body against something hard, and the broom's twigs rattling after it.
      hit("lowpass", 330, 0.9, 0, 0.003, 0.2, 1),
      hit("bandpass", 760, 0.9, 0.004, 0.002, 0.07, 0.5),
    ],
    tones: [{ delay: 0, from: 105, to: 46, decay: 0.16, gain: 0.8 }],
    grains: { count: 14, over: 0.3, hit: hit("bandpass", 2300, 2, 0.03, 0.001, 0.02, 0.4) },
  },
  ignite: {
    loud: -20,
    made: 0.91,
    recorded: 2.1,
    reach: 60,
    hits: [
      // The breath drawn in, the flame catching, and the roar of it going up.
      hit("bandpass", 500, 0.8, 0, 0.12, 0.08, 0.5, 1500),
      hit("lowpass", 420, 0.9, 0.16, 0.006, 0.4, 1, 160),
      hit("bandpass", 1100, 0.6, 0.18, 0.05, 0.6, 0.4, 420),
    ],
    tones: [{ delay: 0.16, from: 130, to: 48, decay: 0.3, gain: 0.8 }],
  },
  boom: {
    loud: -14,
    made: 2.1,
    recorded: 1.95,
    reach: 400,
    hits: [
      // Two cracks, nose and tail of the wave, and the long roll after them.
      hit("lowpass", 1900, 0.7, 0, 0.002, 0.2, 1, 300),
      hit("lowpass", 1600, 0.7, 0.13, 0.002, 0.26, 0.9, 220),
      hit("lowpass", 170, 0.8, 0.14, 0.05, 1.5, 0.8, 60),
    ],
    tones: [{ delay: 0, from: 95, to: 30, decay: 0.45, gain: 0.55 }],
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
