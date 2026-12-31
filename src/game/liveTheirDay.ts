import { hourNow } from "../world/people/day/hourNow";
import type { Hour } from "../world/people/day/dayRules";
import type { Villager } from "../world/people/Villager";
import type { World } from "./buildWorld";

/** The hour, as one villager sees it from where he works. */
export function hourOf(world: World, villager: Villager): Hour {
  const { x, z } = villager.yard.work;
  const { dayNight, weather, snow, bedtimeOf } = world;
  return hourNow(dayNight.totalHours, weather.state, snow.standsAt(x, z), bedtimeOf());
}

/**
 * What the day throws back at a face, 0 to 1: from first light to a sun a hand's breadth
 * up, less under a black sky.
 */
export function daylightOn({ dayNight, weather }: World): number {
  const up = Math.min(1, Math.max(0, (dayNight.sunAndMoon.sunHeight + 0.08) / 0.3));
  return up * (1 - 0.55 * weather.state.darkness);
}

/** Every step: the villagers go on with their day. After the fires, which know the house the player is in. */
export function liveTheirDay(world: World, seconds: number): void {
  const { villagers, dayNight, fires, houses, eye } = world;
  const inside = houses[fires.houseInside]?.blueprint.name ?? null;
  const hours = dayNight.totalHours;
  const hour = (villager: Villager): Hour => hourOf(world, villager);
  villagers.update(seconds, hours, hour, eye, inside, daylightOn(world));
}
