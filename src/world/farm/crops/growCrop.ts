import { clamp01 } from "../../blend";
import type { CropHour } from "./cropHour";
import type { CropKind } from "./cropKinds";

/** How a crop is doing: 0 to 1 of the way to ripe, of the water it can hold, and of its health. */
export type Growing = { grown: number; water: number; health: number };

/** Soil just turned is damp from below. */
export const FRESHLY_SOWN: Readonly<Growing> = { grown: 0, water: 0.6, health: 1 };

/** Past this share grown it is above the ground, where frost can reach it. */
export const UP_AT = 0.08;
/** Below this much water it grows slower, and says so. */
export const THIRSTY = 0.3;

/** Hours a full watering lasts at 20 degrees; in the cold it lasts far longer. */
const DRIES_IN = 6 * 24;
/** Hours of the heaviest rain that soak dry soil through. */
const SOAKS_IN = 3;
/** Growth left with no water at all. */
const PARCHED = 0.1;
/** Hours it lives with no water. */
const DIES_DRY_IN = 5 * 24;
/** Health lost in an hour for every degree colder than it can stand. */
const FROSTBITE = 0.02;
/** Hours of good growing that bring it back from the edge. */
const HEALS_IN = 6 * 24;

/**
 * One hour of a crop's life. Only arithmetic: a thousand squares pass an hour
 * in a few hundredths of a millisecond, which is what lets a field be replayed
 * from the day it was sown instead of being saved.
 */
export function passHour(
  crop: Growing,
  kind: CropKind,
  hour: Readonly<CropHour>,
  altitude: number,
  watered: boolean,
): void {
  if (crop.health <= 0) return;
  const temperature = hour.atSea - hour.perMetre * altitude;
  const ripe = crop.grown >= 1;
  let harm = crop.grown > UP_AT ? Math.max(0, kind.hardyTo - temperature) * FROSTBITE : 0;
  if (!ripe) {
    const [none, best] = kind.warmth;
    const warmth = clamp01((temperature - none) / (best - none));
    const drink = PARCHED + (1 - PARCHED) * clamp01(crop.water / THIRSTY);
    crop.grown = Math.min(1, crop.grown + (warmth * drink) / kind.ripensIn);
    // Ripe grain is dry anyway: only a growing one can die of thirst.
    if (crop.water <= 0) harm += 1 / DIES_DRY_IN;
  }
  crop.health = harm > 0 ? crop.health - harm : Math.min(1, crop.health + 1 / HEALS_IN);
  const drying = (0.15 + 0.85 * clamp01(temperature / 20)) / DRIES_IN;
  crop.water = watered ? 1 : clamp01(crop.water + hour.rain / SOAKS_IN - drying);
}
