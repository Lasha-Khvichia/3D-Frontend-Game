import type { World } from "../game/buildWorld";
import { showWorldNow } from "../game/stepWorld";
import { playerSection } from "../save/sections/playerSection";
import { restoreTilled } from "../world/farm/tilledField";
import { FriendClock } from "./FriendClock";
import type { FriendMessage } from "./friendMessages";
import { SharedDeeds } from "./SharedDeeds";

type Enter = Extract<FriendMessage, { type: "enter" }>;

/** The host's world in the fewest words: its hour, and what the hour cannot tell. The field follows. */
export function describeWorld(world: World, running: boolean): Enter {
  const { bean, camera } = world.player.controller;
  return {
    type: "enter",
    ...{ hours: world.dayNight.totalHours, running },
    spells: world.weather.heldSpells,
    out: world.fires.out,
    openings: world.openings.left.map((state, index) => ({ ...state, index })),
    ...{ x: bean.position.x, z: bean.position.z, yaw: camera.rotation.y },
  };
}

/**
 * Turns the guest's running game into the host's world, and stands them where the host is.
 * They keep what they carry. Their own world comes back when the page is loaded again: the save
 * was written before this, and nothing is written after it.
 */
export function enterWorld(world: World, host: Enter): FriendClock {
  const clock = new FriendClock(host.hours, host.running);
  // The clock first: the snow and the wet ground are replayed from the hour.
  world.dayNight.follow(clock);
  restoreTilled([]);
  world.crops.fromSave([]);
  const deeds = new SharedDeeds(world);
  deeds.apply({ type: "weather", spells: host.spells });
  deeds.apply({ type: "fires", out: host.out });
  deeds.apply({ type: "openings", openings: host.openings });
  playerSection.restore(world, { x: host.x, z: host.z, yaw: host.yaw });
  world.streaming.prime(world.player.controller.bean.position);
  world.farming.soil.relay(world.eye);
  showWorldNow(world);
  return clock;
}
