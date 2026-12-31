import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { World } from "./buildWorld";

/** The hour you get up. */
const MORNING = 7;
/** Looking north as you stand up, towards the door. */
const NORTH = 0;

/**
 * The bed within reach that the player is looking at: `E` sleeps until the
 * next seven in the morning, at any hour of the day. Answers the line to
 * show, or an empty string: on the press too, so the same press does not go
 * on to the shutters over the bed.
 *
 * Nothing has to be told that the night has passed. The weather, the snow and
 * the crops are all worked out from the clock, so moving it moves them.
 */
export function goToBed(world: World, facing: Vector3, pressed: boolean): string {
  const { bed, blackout, player, sound } = world;
  if (!bed.isLookedAt(player.controller.camera.globalPosition, facing)) return "";
  if (world.dayNight.isLed) return "The night passes when your friend sleeps: this is their world";
  if (pressed) {
    sound.deed("sleep");
    blackout.start("You sleep…", () => getUp(world));
  }
  return "E  sleep until morning";
}

/** In the dark: the clock on to the morning, rested, standing beside the bed. */
function getUp(world: World): void {
  const { beside } = world.bed.place;
  world.player.controller.teleportTo(beside.x, beside.z, NORTH);
  world.dayNight.wakeAt(MORNING);
  world.health.refill();
  world.bodyWarmth.rest();
  world.streaming.prime(world.player.controller.bean.position);
}
