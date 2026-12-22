import { SEA_LEVEL } from "../terrain/terrainConstants";
import { RING_GAP } from "./createSeaDisc";
import { BREAKS_AT, WASH_ALONG_X, WASH_ALONG_Z, WASH_DEPTH } from "./shoreRules";

const f = (value: number): string => value.toFixed(4);

/** Slopes in the pool map run from minus this to this; the bytes hold them as shares of it. */
export const POOL_STEEPEST = 0.6;

/**
 * Lines of foam rolling up the shallows in a high sea: radians of one for each
 * metre of depth, on the shelf that is waded and on the slope past it. Both
 * come to a line about every 9 m.
 */
const SHELF = 1.1;
const BORES_NEAR = 17;
const BORES_FAR = 1.7;

/** The numbers both shader languages share, written once so the two cannot differ. */
export const LOOK = {
  seaLevel: f(SEA_LEVEL),
  ringGap: f(RING_GAP),
  breaksAt: f(BREAKS_AT),
  washX: f(WASH_ALONG_X),
  washZ: f(WASH_ALONG_Z),
  washDepth: f(WASH_DEPTH),
  poolSteepest: f(POOL_STEEPEST),
  shelf: f(SHELF),
  boresNear: f(BORES_NEAR),
  boresFar: f(BORES_FAR),
  /** The deep's colour at the foot of a wave, near its crest, and in a storm. */
  trough: "0.055, 0.2, 0.28",
  crest: "0.15, 0.42, 0.44",
  storm: "0.13, 0.27, 0.29",
  foam: "0.86, 0.9, 0.92",
} as const;
