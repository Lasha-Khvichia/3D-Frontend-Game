import type { World } from "./buildWorld";

/** Where you come to: the village street, the next morning. */
const HOME = { x: 0, z: 0, hour: 8 };

/** Takes a blow. The one that puts you down ends any flight, and you wake in the village. */
export function hurtPlayer(world: World, amount: number): void {
  if (world.blackout.out || !world.health.hurt(amount)) return;
  world.player.controller.flight.end();
  world.blackout.start("Everything goes dark…", () => wakeInTheVillage(world));
}

/** In the dark: back to the village street, the clock on to the morning, healed. */
function wakeInTheVillage(world: World): void {
  world.player.controller.teleportTo(HOME.x, HOME.z, 0);
  world.dayNight.wakeAt(HOME.hour);
  world.health.refill();
  world.bodyWarmth.rest();
  // A teleport must build what is round the new place before it is seen.
  world.streaming.prime(world.player.controller.bean.position);
}
