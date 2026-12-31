import type { Scene } from "@babylonjs/core/scene";
import { IndoorSnow } from "../world/weather/snow/indoors/IndoorSnow";
import type { Land } from "./buildLand";
import type { Village } from "./buildVillage";
import type { WorldWeather } from "./buildWeather";

/** Snow brought into the houses: off the player's boots, and in at an open door. */
export function buildIndoorSnow(
  scene: Scene,
  { eye, terrain, godRays, dayNight }: Land,
  { houses, openings, fires, houseAir }: Village,
  { snow, weather }: WorldWeather,
) {
  // Each hearth is in the house at the same place in the list.
  const rooms = houses.map(({ footprint }, i) => {
    const { air } = houseAir.rooms[i]!;
    return { floor: footprint, hearth: fires.hearths[i]!, airOnFloor: () => air.at(0) };
  });
  const lyingAt = (x: number, z: number): number => snow.depthAt(x, z, terrain.heightAt(x, z));
  const indoorSnow = new IndoorSnow(
    scene,
    rooms,
    openings,
    weather.state,
    eye,
    lyingAt,
    snow.pressed,
  );
  snow.onBoot((foot, stood) => indoorSnow.step(foot, stood));
  // Flat on a floor: nothing a sun shaft or a halo would miss.
  godRays.excludeFromOcclusion(indoorSnow.mesh);
  dayNight.sunAndMoon.glow.exclude(indoorSnow.mesh);
  return { indoorSnow };
}
