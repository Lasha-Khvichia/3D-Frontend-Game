import { lerp, smoothStep } from "../../blend";
import { SEA_LEVEL } from "../terrainConstants";
import type { PlannedRiver, RiverHit } from "./plannedRiver";
import { BANK_DROP } from "./riverProfile";

/** How steeply the valley sides rise away from the water, as rise per metre. */
const VALLEY_RISE = 0.22;
/** River water is recorded this far past the channel edge, so the bank itself counts as shore. */
const SHORE = 2;

/**
 * The ground at one sample once a river is cut into it: a channel for the
 * water, and a valley either side for the channel to sit in.
 *
 * Only ever lowers the ground. A river that raised it would build a dyke
 * across every dip it crossed.
 *
 * The sample is measured against the nearest stretch of the river (`hit`),
 * and shaped by how far across the river it is: bed in the middle, bank at
 * the channel's edge, valley side beyond, and untouched ground past that.
 */
export function carvedHeight(height: number, river: PlannedRiver, hit: RiverHit): number {
  const { profile } = river;
  const { distance, index } = hit;
  const width = profile.halfWidth[index] ?? 0;
  const surface = profile.surface[index] ?? 0;
  const bank = surface + BANK_DROP;

  // The valley side, fading out to untouched ground at its outer edge so it
  // leaves no crease where the cutting stops. None right at the spring, where
  // the water comes out of the rock rather than out of a valley.
  const reach = profile.valley[index] ?? 0;
  let carved = height;
  if (reach > 1) {
    const valley = bank + Math.max(0, distance - width) * VALLEY_RISE;
    const fade = 1 - smoothStep(width + reach * 0.6, width + reach, distance);
    carved = lerp(height, Math.min(height, valley), fade);
  }

  if (distance < width) {
    // A rounded bed that meets the bank exactly at the channel's edge.
    const across = (distance / width) ** 2;
    const bed = surface - (profile.depth[index] ?? 0) * (1 - across) + BANK_DROP * across;
    carved = Math.min(carved, bed);
  }
  return Math.fround(carved);
}

/**
 * The river's water surface at the sample, or minus infinity where it has
 * none: past the channel and its shore, or where the river has reached the
 * sea, whose own level covers it.
 */
export function riverLevel(river: PlannedRiver, hit: RiverHit): number {
  const { profile } = river;
  const width = profile.halfWidth[hit.index] ?? 0;
  const surface = profile.surface[hit.index] ?? 0;
  return hit.distance < width + SHORE && surface > SEA_LEVEL ? surface : -Infinity;
}
