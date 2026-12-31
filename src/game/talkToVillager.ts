import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { say } from "../ui/spokenWords";
import { sayingsNow } from "../world/people/sayings";
import type { Villager } from "../world/people/Villager";
import { forecastFor } from "../world/weather/forecast";
import type { World } from "./buildWorld";
import { hourOf } from "./liveTheirDay";

/** Hours after which somebody greets you again instead of going on from where you were. */
const GREETS_AGAIN = 2;

type Talk = { said: number; at: number };
const talks = new Map<Villager, Talk>();

/**
 * The villager within reach that the player is looking at: `E` speaks to him.
 * Answers the line to show, or an empty string. Each press brings the next thing he
 * has to say: his greeting, what he is at, and tomorrow's weather, which he
 * gets right, because he reads it from the same sky.
 */
export function talkToVillager(world: World, facing: Vector3, pressed: boolean): string {
  const { villagers, player, dayNight, fires, houses } = world;
  const villager = villagers.lookedAt(player.controller.camera.globalPosition, facing);
  if (!villager) return "";
  if (pressed) {
    const hours = dayNight.totalHours;
    const last = talks.get(villager);
    const said = last && hours - last.at < GREETS_AGAIN && hours >= last.at ? last.said + 1 : 0;
    const { house } = villager.places;
    const inHisHouse = houses[fires.houseInside] === house;
    const tomorrow = forecastFor(dayNight.dayNumber + 1, villager.at.y);
    const lines = sayingsNow(villager.task, hourOf(world, villager), tomorrow, inHisHouse);
    talks.set(villager, { said, at: hours });
    // Greeted once, he goes round the rest.
    const line = said === 0 ? lines[0]! : lines[1 + ((said - 1) % (lines.length - 1))]!;
    villager.listen(say(villager.name, line));
  }
  return `E  talk to ${villager.name}`;
}
