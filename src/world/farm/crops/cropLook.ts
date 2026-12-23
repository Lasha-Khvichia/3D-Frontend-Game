import { clamp01 } from "../../blend";
import type { CropId } from "./cropKinds";
import type { CropModel } from "./cropModels";
import { UP_AT, type Growing } from "./growCrop";

type Colour = readonly [r: number, g: number, b: number];

/** How a square is drawn: which model, how high against that model, and the colour laid over it. */
export type CropLook = { model: CropModel; height: number; r: number; g: number; b: number };

/** A stage of growth: the share grown it lasts until, and its height at the start and the end. */
type Stage = {
  readonly model: CropModel;
  readonly until: number;
  readonly from: number;
  readonly to: number;
};

const seed: Stage = { model: "seed", until: UP_AT, from: 1, to: 1 };
/** Each stage begins about as high as the one before it ended, so nothing jumps overnight. */
const grain = (ear: CropModel, ripe: CropModel, leafiest: number): readonly Stage[] => [
  seed,
  { model: "sprout", until: 0.25, from: 0.4, to: 1.6 },
  { model: "leafy", until: 0.58, from: 0.5, to: leafiest },
  { model: ear, until: 0.88, from: 0.75, to: 1 },
  { model: ripe, until: Infinity, from: 1, to: 1 },
];

const STAGES: Readonly<Record<CropId, readonly Stage[]>> = {
  barley: grain("barley-ear", "barley-ripe", 1.45),
  rye: grain("rye-ear", "rye-ripe", 2.1),
  turnip: [
    seed,
    { model: "turnip-sprout", until: 0.3, from: 0.5, to: 1.5 },
    { model: "turnip-leafy", until: 0.8, from: 0.45, to: 1.25 },
    { model: "turnip-ripe", until: Infinity, from: 0.85, to: 1 },
  ],
};

/** Grain is painted without its colour: these are it, young, and ripe. */
const YOUNG: Colour = [0.5, 0.86, 0.26];
const GREEN: Colour = [0.52, 0.76, 0.3];
const GOLD: Readonly<Record<CropId, Colour>> = {
  barley: [1.32, 1.02, 0.48],
  rye: [1.16, 0.96, 0.58],
  turnip: [1, 1, 1],
};
/** Grain turns from here to ripe. */
const TURNS_FROM = 0.68;
/** Straw left to rot, and a turnip leaf gone brown. */
const DEAD_GRAIN: Colour = [0.58, 0.47, 0.33];
const DEAD_LEAF: Colour = [1.15, 0.62, 0.5];
const SLUMPED = 0.62;
/** A crop this unhealthy is drawn halfway to dead, so a dry field can be seen from the gate. */
const POORLY = 0.45;

/** What a crop looks like now. One object, rewritten each call. */
export function cropLookOf(kind: CropId, now: Readonly<Growing>, out: CropLook): CropLook {
  const stages = STAGES[kind];
  const index = stages.findIndex(({ until }) => now.grown < until);
  const { model, until, from, to } = stages[index]!;
  const began = stages[index - 1]?.until ?? 0;
  const through = Number.isFinite(until) ? clamp01((now.grown - began) / (until - began)) : 1;
  out.model = model;
  out.height = from + (to - from) * through;
  colourOf(kind, now.grown, out);
  if (model === "seed") return out;
  const poorly = now.health <= 0 ? 1 : clamp01(1 - now.health) * POORLY;
  mix(out, kind === "turnip" ? DEAD_LEAF : DEAD_GRAIN, poorly);
  if (now.health <= 0) out.height *= SLUMPED;
  return out;
}

function colourOf(kind: CropId, grown: number, out: CropLook): void {
  // A turnip's and a seed's own colours are in the picture.
  const painted = kind === "turnip" || grown < UP_AT;
  [out.r, out.g, out.b] = painted ? [1, 1, 1] : YOUNG;
  if (painted) return;
  mix(out, GREEN, clamp01(grown / TURNS_FROM));
  mix(out, GOLD[kind], clamp01((grown - TURNS_FROM) / (1 - TURNS_FROM)) ** 1.4);
}

function mix(into: CropLook, [r, g, b]: Colour, share: number): void {
  into.r += (r - into.r) * share;
  into.g += (g - into.g) * share;
  into.b += (b - into.b) * share;
}
