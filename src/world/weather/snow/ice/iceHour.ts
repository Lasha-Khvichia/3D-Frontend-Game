import { smoothStep } from "../../../blend";

/**
 * Ice grows with the square root of the frost it has had — Stefan's law, the
 * standard rule for ice — because it keeps the cold off the water under it.
 * Metres per square root of a degree-day: slower than on a pond, since a
 * river and the sea keep moving.
 */
const GROWTH = 0.018;
/** Metres a degree-day over freezing takes away: 6 mm, so a winter's ice needs a week or two of spring. */
const MELT = 0.006;
/** Rain is warmer than the ice it falls on: metres a day of the heaviest. */
const RAIN_MELT = 0.02;

/** Ice this thick is the first to be seen; and this thick it holds a person, by the usual rule for walking out on it. */
export const ICE_SKIN = 0.015;
export const ICE_HOLDS_A_PERSON = 0.1;

/** Salt keeps the sea open below a river's freezing point. */
const SEA_FREEZES = -1.5;
/**
 * The sea is worked out at four depths, in metres: at the beach, off the
 * shelf, on the way down, and over the deep floor (`coastProfile`).
 */
export const SEA_DEPTHS = [1, 3, 8, 21] as const;
/** Days the water at each takes to follow the air: the more water, the more cold it swallows first. */
const FOLLOWS_IN = [5, 10, 18, 30] as const;

/** What an hour of the air did to a sheet of ice, in metres. `freezing` is the degree at which its water freezes. */
export function iceAfterHour(ice: number, air: number, rain: number, freezing = 0): number {
  if (air < freezing) return Math.sqrt(ice * ice + (GROWTH * GROWTH * (freezing - air)) / 24);
  if (air <= 0) return ice;
  return Math.max(0, ice - (MELT * air + RAIN_MELT * rain) / 24);
}

/** The sea by its depth (`SEA_DEPTHS`): degrees of the water, and metres of ice on it. */
export type SeaCold = { readonly water: number[]; readonly ice: number[] };

/** The sea before any winter, `degrees` warm to the bottom. */
export const openSea = (degrees: number): SeaCold => ({
  water: SEA_DEPTHS.map(() => degrees),
  ice: SEA_DEPTHS.map(() => 0),
});

/**
 * One hour of the air over the sea. The water follows it slowly, and only
 * once it is as cold as salt water gets does ice begin: so the beach freezes
 * first, and the deep weeks later or not at all. Under ice it stays that cold
 * until the last of the ice is gone.
 */
export function chillSea({ water, ice }: SeaCold, air: number, rain: number): void {
  for (let at = 0; at < SEA_DEPTHS.length; at += 1) {
    if (ice[at]! === 0) {
      const warmer = water[at]! + (air - water[at]!) / (FOLLOWS_IN[at]! * 24);
      water[at] = Math.max(SEA_FREEZES, warmer);
      if (warmer >= SEA_FREEZES) continue;
    }
    ice[at] = iceAfterHour(ice[at]!, air, rain, SEA_FREEZES);
  }
}

/** Share of the water that ice this thick leaves open to the wind: waves die under a closing sheet. */
export function openShare(ice: number): number {
  return 1 - smoothStep(ICE_SKIN, ICE_HOLDS_A_PERSON, ice);
}

/** Reads between the four depths: the value over water this deep. */
export function atSeaDepth(values: readonly number[], depth: number): number {
  let at = 0;
  while (at < SEA_DEPTHS.length - 2 && depth > SEA_DEPTHS[at + 1]!) at += 1;
  const [shallow, deep] = [SEA_DEPTHS[at]!, SEA_DEPTHS[at + 1]!];
  const share = Math.min(1, Math.max(0, (depth - shallow) / (deep - shallow)));
  return values[at]! + (values[at + 1]! - values[at]!) * share;
}
