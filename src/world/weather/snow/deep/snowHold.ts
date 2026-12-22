import { hashed } from "../../weatherNoise";
import { MOST_HELD } from "./snowSizes";

/** Metres over the water where snow starts to lie, and where it lies in full. */
const FROM_WATER = 0.15;
const CLEAR_OF_WATER = 1.1;
/** Rise per metre where snow starts to slide off, and where only a skin of it is left. */
const SLIDES_FROM = 0.9;
const SLIDES_BY = 1.8;
const LEFT_ON_A_FACE = 0.15;
/** Metres across a drift, and how much the wind piles up or scours away at most. */
const DRIFT_LENGTH = 11;
const DRIFT = 0.18;

function smooth(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * How much of the snow that has fallen lies on open ground here, from 0 on
 * water to a little over 1 in a drift. The drawn ground keeps this in each
 * corner (`createPatchMesh`), and the snow round the player in its bed map
 * (`SnowBed`), so both stand equally high where they meet.
 */
export function snowHold(x: number, z: number, aboveWater: number, steepness: number): number {
  const dry = smooth(FROM_WATER, CLEAR_OF_WATER, aboveWater);
  if (dry === 0) return 0;
  const onSlope = 1 - (1 - LEFT_ON_A_FACE) * smooth(SLIDES_FROM, SLIDES_BY, steepness);
  return Math.min(MOST_HELD, dry * onSlope * (1 + DRIFT * driftAt(x, z)));
}

/** The long, low waves the wind lays snow in, −1 to 1. */
function driftAt(x: number, z: number): number {
  const across = x / DRIFT_LENGTH;
  const along = z / DRIFT_LENGTH;
  const column = Math.floor(across);
  const row = Math.floor(along);
  const tx = smooth(0, 1, across - column);
  const tz = smooth(0, 1, along - row);
  const near = hashed2(column, row) * (1 - tx) + hashed2(column + 1, row) * tx;
  const far = hashed2(column, row + 1) * (1 - tx) + hashed2(column + 1, row + 1) * tx;
  return (near + (far - near) * tz) * 2 - 1;
}

const hashed2 = (column: number, row: number): number => hashed(column * 7919 + row, 611);
