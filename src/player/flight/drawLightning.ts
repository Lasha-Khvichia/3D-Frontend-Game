import { clamp01 } from "../../world/blend";
import { CLOUD_TOP } from "../../world/sky/cloudLayer";
import type { Strike } from "../../world/weather/storm/lightningStrikes";
import { hashed } from "../../world/weather/weatherNoise";
import type { PlayerController } from "../PlayerController";

/** Metres of air under the broom at which lightning first finds it, and at which it finds it most. */
export const FOUND_ABOVE = 45;
const FOUND_MOST = 220;
/** The share of a storm's strikes that then hit it. */
const MOST_HITS = 0.5;
/** Metres off the bolt is drawn, and how far to one side of the way the rider looks. */
const BESIDE = 30;
const ASIDE = 0.35;

/**
 * Lightning takes the highest thing about, and in a storm that is a flier.
 * Given each strike before it is shown: the higher the broom, the more often
 * the strike is moved to it, and the broom drops out of the air. Decided by a
 * hash of the strike, like everything else about the weather.
 */
export function drawLightning(strike: Strike, rider: PlayerController): void {
  // Over the clouds there is nothing for it to come out of.
  if (!rider.isFlying || rider.bean.position.y > CLOUD_TOP) return;
  const { clearance } = rider.flight;
  const chance = MOST_HITS * clamp01((clearance - FOUND_ABOVE) / (FOUND_MOST - FOUND_ABOVE));
  const roll = hashed(Math.floor(strike.at * 1000), 46);
  if (roll >= chance) return;
  strike.distance = BESIDE;
  strike.bearing = rider.camera.rotation.y + (roll < chance / 2 ? ASIDE : -ASIDE);
  strike.brightness = 1;
  rider.strikeDown();
}
