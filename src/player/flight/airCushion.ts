import { PLAYER_HEIGHT } from "../createPlayerBean";
import { smoothStep } from "../../world/blend";
import { restingAt, type Ground } from "../../world/terrain/Ground";

/** Metres a second at which the air under the broom begins to bear it up, and at which it does so in full. */
const BEARS_FROM = 60;
const BEARS_FULL = 110;
/** Metres it keeps between the feet and the ground: over every house, and every tree even in a dive. */
const THICK = 20;
/** Seconds ahead the ground is felt at. */
const FEELS_AHEAD = [0.12, 0.25, 0.45, 0.7, 1] as const;

type Point = { readonly x: number; readonly y: number; readonly z: number };

/** The top of the ground here, of the snow that carries a rider, or of the water. */
export function surfaceAt(ground: Ground, x: number, z: number): number {
  return ground.waterDepthAt(x, z) > 0 ? ground.waterSurfaceAt(x, z) : restingAt(ground, x, z);
}

/**
 * The least it may rise this step, metres a second, for a rocket to follow
 * the hills and not fly into them: at the speed of sound nobody can steer
 * over a rise 300 m off. Minus infinity at any pace a rider can steer at.
 */
export function cushionRise(
  ground: Ground,
  at: Point,
  velocity: Readonly<{ x: number; z: number }>,
  pace: number,
): number {
  const share = smoothStep(BEARS_FROM, BEARS_FULL, pace);
  if (share === 0) return -Infinity;
  const keepAt = at.y - PLAYER_HEIGHT / 2 - THICK * share;
  let least = -Infinity;
  for (const ahead of FEELS_AHEAD) {
    const top = surfaceAt(ground, at.x + velocity.x * ahead, at.z + velocity.z * ahead);
    least = Math.max(least, (top - keepAt) / ahead);
  }
  return least;
}
