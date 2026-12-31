import { hashed } from "../../weatherNoise";
import type { SnowTexel } from "./PressedSnow";

/** Half a boot's length, and half its width at the ball, the waist and the heel. */
const HALF_LENGTH = 0.15;
const BALL = 0.054;
const WAIST = 0.036;
const HEEL = 0.042;
/** Metres from the toe a print is felt: its hole, its sloped sides and its rim. */
export const PRINT_REACH = 0.46;
/** Rise per metre of a hole's sides, and the least metres they take from top to floor. */
const SIDES = 6;
const NARROWEST_SIDE = 0.06;
/** The rim pushed up round it: its share of the depth, its height at most, and its width. */
const RIM_SHARE = 0.22;
const HIGHEST_RIM = 0.035;
const RIM_WIDTH = 0.07;
/** The groove a leg drags in behind the heel: its length, its half width, and the most of its depth. */
const DRAG = 0.3;
const DRAG_WIDE = 0.045;
const DEEPEST_DRAG = 0.14;
/** The sole's bars: metres from one to the next, and how far they stand out. */
const TREAD = 0.066;
const TREAD_DEEP = 0.006;

export type Print = {
  readonly x: number;
  readonly z: number;
  /** The way the toe points, one metre long. */
  readonly towardX: number;
  readonly towardZ: number;
  /** Metres of snow that stood where the boot came down. */
  readonly stood: number;
  /** Metres of it that are left under the sole, by the weight on it (`SnowFooting`). */
  readonly rests: number;
};

/** Metres of snow standing on a texel, `lies` having fallen there. */
export const standsOn = (texel: Readonly<SnowTexel>, lies: number): number =>
  Math.max(0, lies - texel.gone) + texel.piled;

/** Takes snow off a texel until no more than `height` stands: what was piled on it goes first. */
export function lowerTo(texel: SnowTexel, lies: number, height: number): void {
  const over = standsOn(texel, lies) - height;
  if (over <= 0) return;
  const pile = Math.min(texel.piled, over);
  texel.piled -= pile;
  texel.gone = Math.min(lies, texel.gone) + over - pile;
}

/**
 * One boot on its way down, `share` of the way: the snow under the sole
 * packed as far as the weight on it goes, the sides of the hole sloping out, and a broken rim
 * pushed up round it.
 */
export function pressBoot(texel: SnowTexel, lies: number, print: Print, share: number): void {
  const overX = texel.x - print.x;
  const overZ = texel.z - print.z;
  const along = overX * print.towardX + overZ * print.towardZ;
  const across = overX * print.towardZ - overZ * print.towardX;
  const { stood } = print;
  const bottom = Math.min(stood, print.rests);
  const hole = stood - bottom;
  const crumble = lump(texel.x, texel.z);
  const outside = outsideSole(along, across) - 0.018 * crumble * Math.min(1, hole * 6);
  if (outside > PRINT_REACH) return;
  const tread = outside < -0.008 ? treadAt(along) * Math.min(1, hole * 20) : 0;
  const sole = stood + (bottom + tread - stood) * share;
  const steep = Math.min(SIDES, (stood - sole) / NARROWEST_SIDE);
  const height = sole + Math.max(0, outside) * steep;
  lowerTo(
    texel,
    lies,
    Math.min(height, dragged(stood, hole, -along - HALF_LENGTH, across, crumble)),
  );
  if (steep <= 0) return;
  const past = outside - (stood - sole) / steep;
  if (past < 0 || past > RIM_WIDTH) return;
  const rim = Math.min(HIGHEST_RIM, hole * RIM_SHARE) * share * (0.35 + 0.65 * crumble);
  const edge = 1 - past / RIM_WIDTH;
  texel.piled = Math.max(texel.piled, rim * edge * Math.min(1, past / 0.015));
}

/** How high the snow is left where the leg came in through it, `behind` metres past the heel. */
function dragged(
  stood: number,
  hole: number,
  behind: number,
  across: number,
  crumble: number,
): number {
  if (behind < 0 || behind > DRAG) return stood;
  const deep = Math.min(DEEPEST_DRAG, hole * 0.55) * (1 - behind / DRAG) * (0.7 + 0.5 * crumble);
  const side = Math.min(1, Math.abs(across) / (DRAG_WIDE * (1.6 - behind / DRAG)));
  return stood - deep * (1 - side * side);
}

/** Metres outside the sole's outline, less than 0 within it. */
function outsideSole(along: number, across: number): number {
  const t = along / HALF_LENGTH;
  const half = t > 0 ? BALL - (BALL - WAIST) * (1 - Math.min(1, t * 2.4)) : waistOrHeel(-t);
  const rounded = half * Math.sqrt(Math.max(0, 1 - Math.max(0, Math.abs(t) - 0.55) ** 2 / 0.2025));
  const pastEnd = Math.abs(along) - HALF_LENGTH;
  if (pastEnd > 0) return Math.hypot(pastEnd, across);
  return Math.abs(across) - rounded;
}

const waistOrHeel = (back: number): number => WAIST + (HEEL - WAIST) * Math.min(1, back * 2);

/** The sole's bars, and the arch between ball and heel that hardly presses. */
function treadAt(along: number): number {
  const arch = Math.max(0, 1 - Math.abs(along + 0.03) / 0.022);
  return TREAD_DEEP * (1 + Math.sin((along / TREAD) * Math.PI * 2)) + 0.012 * arch;
}

/** Snow breaks unevenly: 0 to 1, the same at the same place, in lumps of about 6 cm. */
export function lump(x: number, z: number): number {
  const across = x / 0.06;
  const along = z / 0.06;
  const column = Math.floor(across);
  const row = Math.floor(along);
  const tx = across - column;
  const tz = along - row;
  const at = (c: number, r: number): number => hashed(c, r, 77);
  const near = at(column, row) * (1 - tx) + at(column + 1, row) * tx;
  const far = at(column, row + 1) * (1 - tx) + at(column + 1, row + 1) * tx;
  return near + (far - near) * tz;
}
