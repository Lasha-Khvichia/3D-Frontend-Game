import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { World } from "./buildWorld";
import { broomWords } from "./rideBroom";
import { eatHeld } from "./eatHeld";
import { fillBucket } from "./fillBucket";
import { goToBed } from "./goToBed";
import { shovelSnow } from "./shovelSnow";
import { talkToVillager } from "./talkToVillager";
import { tendFire } from "./tendFire";
import { workTheField } from "./workTheField";

/** The camera's own forward, asked for once rather than built every step. */
const FORWARD = Vector3.Forward();
const NO_KEYS = { open: false, lock: false };

/**
 * What the player's hands are doing to the world: a villager to talk to, a fire, a bed or a
 * shutter within reach, the square of field they are aiming at, or the snow on it.
 *
 * On the broom, or falling, there is nothing in reach: only the broom has
 * something to say (`broomWords`).
 *
 * A shutter is offered the key first, so standing at a window opens it rather
 * than ploughing the doorstep. Runs before the player's own update, which
 * clears any key press nothing took.
 */
export function workTheGround(world: World, seconds: number): string {
  const { player, eye, blackout } = world;
  const taken = player.takeOpeningKeys();
  const inTheAir = blackout.out ? null : broomWords(world);
  // Asleep or knocked out, a key does nothing.
  const keys = blackout.out ? NO_KEYS : taken;
  const facing = player.controller.camera.getDirection(FORWARD);
  if (inTheAir !== null) {
    // Doors and shutters go on swinging.
    world.openings.update(seconds, eye, NO_KEYS);
    world.farming.mark(null, false);
    return inTheAir;
  }
  // The shovel is worked by the mouse, not by a key: a door or a fire within reach is
  // no reason to miss the moment the snow leaves its blade, or it never does.
  const shovelling = blackout.out ? "" : shovelSnow(world);
  // One press does one thing: whoever is looked at has it, then the fire or the bed, not the shutters beside it.
  const indoors =
    talkToVillager(world, facing, keys.open) ||
    tendFire(world, facing, keys.open) ||
    goToBed(world, facing, keys.open);
  const left = { open: keys.open && !indoors, lock: keys.lock };
  const atAnOpening = world.openings.update(seconds, eye, left);
  if (indoors || atAnOpening || blackout.out) {
    world.farming.mark(null, false);
    return blackout.out ? "" : indoors || atAnOpening;
  }
  const eating = eatHeld(world);
  const filling = fillBucket(world, facing, keys.open);
  // At the water's edge the press fills the bucket; it does not water the bank too.
  const atTheField = workTheField(world, facing, keys.open && !filling);
  return filling || atTheField || shovelling || eating;
}
