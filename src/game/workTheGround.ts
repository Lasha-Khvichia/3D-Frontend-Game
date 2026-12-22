import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { World } from "./buildWorld";
import { shovelSnow } from "./shovelSnow";
import { tendFire } from "./tendFire";

/** The camera's own forward, asked for once rather than built every step. */
const FORWARD = Vector3.Forward();

/**
 * What the player's hands are doing to the world: a fire or a shutter within
 * reach, the ground they are aiming at, or the snow on it.
 *
 * A shutter is offered the key first, so standing at a window opens it rather
 * than ploughing the doorstep. Runs before the player's own update, which
 * clears any key press nothing took.
 */
export function workTheGround(world: World, seconds: number): string {
  const { player, eye } = world;
  const keys = player.takeOpeningKeys();
  const facing = player.controller.camera.getDirection(FORWARD);
  const atTheFire = tendFire(world, facing, keys.open);
  // One press does one thing: the fire looked at has it, not the shutters beside it.
  const left = { open: keys.open && !atTheFire, lock: keys.lock };
  const atAnOpening = world.openings.update(seconds, eye, left);
  if (atTheFire || atAnOpening) return atTheFire || atAnOpening;
  const shovelling = shovelSnow(world);
  const snowAt = (x: number, z: number): number => world.snow.standsAt(x, z);
  const { holdingHoe } = world.carrying;
  return world.farming.update(eye, facing, keys.open, snowAt, holdingHoe) || shovelling;
}
