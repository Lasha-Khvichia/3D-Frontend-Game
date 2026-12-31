import type { Scene } from "@babylonjs/core/scene";
import { Barrels } from "../world/barrels/Barrels";
import { Bed } from "../world/bed/Bed";
import { HOME } from "../world/bed/bedPlace";
import { FireShadows } from "../world/fire/FireShadows";
import { VillageFires } from "../world/fire/VillageFires";
import { buildFloors } from "../world/houses/buildFloors";
import { buildSettlements } from "../world/houses/buildSettlements";
import { Cobbles } from "../world/roads/Cobbles";
import { buildLanterns } from "../world/nightLights/buildLanterns";
import { NightLights } from "../world/nightLights/NightLights";
import { WindowGlow } from "../world/nightLights/WindowGlow";
import { VillageOpenings } from "../world/openings/VillageOpenings";
import { buildWoodcutter, WOODCUTTER_HOME } from "../world/people/woodcutter";
import { HouseAir } from "../world/warmth/HouseAir";
import { Shelter } from "../world/weather/precipitation/Shelter";
import { RoofSnow } from "../world/weather/snow/roofs/RoofSnow";
import type { Land } from "./buildLand";

export type Village = ReturnType<typeof buildVillage>;

/**
 * Every house on the island, with its doors and shutters, its fireplace and
 * its chimney, all casting shadows from the sun.
 */
export function buildVillage(scene: Scene, { dayNight, godRays, player, terrain }: Land) {
  const { sunAndMoon } = dayNight;
  const houses = buildSettlements(scene);
  for (const house of houses) {
    sunAndMoon.addShadowCaster(house.walls);
    sunAndMoon.addShadowCaster(house.roof);
    // Stone and timber sit flat on walls that already block the light.
    for (const detail of house.decor) godRays.excludeFromOcclusion(detail);
  }

  // Boards on every floor. They lie behind walls that hide the sun already.
  const floors = buildFloors(scene, houses);
  godRays.excludeFromOcclusion(floors);
  sunAndMoon.glow.exclude(floors);

  const openings = new VillageOpenings(scene, houses);
  for (const mesh of openings.shadowCasters) sunAndMoon.addShadowCaster(mesh);
  for (const mesh of openings.occlusionSkips) godRays.excludeFromOcclusion(mesh);

  // Snow on the roofs. The passes that find what hides the sun do not lift it: the roof does that.
  const roofSnow = new RoofSnow(scene, Shelter.fromHouses(houses).roofs);
  for (const mesh of roofSnow.meshes) {
    godRays.excludeFromOcclusion(mesh);
    sunAndMoon.glow.exclude(mesh);
  }

  // The player's bed, in the cottage that is theirs.
  const bed = new Bed(scene, houses);
  godRays.excludeFromOcclusion(bed.mesh);

  // The woodcutter: himself, his bed, his yard and his bench.
  const woodcutter = buildWoodcutter(scene, houses, (x, z) => terrain.heightAt(x, z));
  godRays.excludeFromOcclusion(woodcutter.bed.mesh);
  for (const mesh of [...woodcutter.body.meshes, ...woodcutter.yard.meshes]) {
    sunAndMoon.addShadowCaster(mesh);
    // Too small to hold up a shaft of sunlight.
    godRays.excludeFromOcclusion(mesh);
  }

  // Fireplaces, chimneys, and the one firelight the whole village shares.
  const fires = new VillageFires(scene, houses);
  for (const mesh of fires.shadowCasters) sunAndMoon.addShadowCaster(mesh);
  // The air in each house, warmed by its fire and let out by its door and its shutters.
  const leaves = [...openings.doors, ...openings.windows];
  const houseAir = new HouseAir(houses, fires.hearths, leaves);
  // The firelight's shadows, drawn only inside its own house: what that house is made of, and the player.
  const fireShadows = new FireShadows(
    fires.light,
    houses.map((house, index) => {
      const own = (opening: { houseName: string }) => opening.houseName === house.blueprint.name;
      return [
        house.walls,
        house.roof,
        ...openings.doors.filter((door) => own(door.opening)).map((door) => door.panel),
        ...openings.windows.filter((window) => own(window.opening)).flatMap((w) => w.panels),
        ...(fires.hearths[index] ? [fires.hearths[index].stonework] : []),
        ...(house.blueprint.name === HOME ? [bed.mesh] : []),
        ...(house.blueprint.name === WOODCUTTER_HOME
          ? [
              woodcutter.bed.mesh,
              ...woodcutter.body.nearMeshes("day"),
              ...woodcutter.body.nearMeshes("night"),
            ]
          : []),
        player.controller.bean,
      ];
    }),
  );

  // Lanterns by every door, along the street and round the greens, and windows lit till bedtime.
  const lanterns = buildLanterns(scene, houses);
  for (const mesh of lanterns.shadowCasters) sunAndMoon.addShadowCaster(mesh);
  for (const mesh of lanterns.occlusionSkips) godRays.excludeFromOcclusion(mesh);
  const windowGlow = new WindowGlow(
    scene,
    openings.windows.map((window) => window.opening),
  );
  const { windows } = openings;
  const nightLights = new NightLights(houses, windows, lanterns.glass, lanterns.places, windowGlow);

  // The cobbled street, bedded into the ground the roads are painted on.
  const cobbles = new Cobbles(scene, (x, z) => terrain.heightAt(x, z));
  godRays.excludeFromOcclusion(cobbles.mesh);

  // Barrels at the houses' corners, drawn once their model has arrived.
  const barrels = new Barrels(scene, houses, (mesh) => {
    sunAndMoon.addShadowCaster(mesh);
    godRays.excludeFromOcclusion(mesh);
  });

  return {
    ...{ houses, floors, openings, bed, fires, fireShadows, houseAir },
    ...{ lanterns, nightLights, cobbles, barrels, roofSnow, woodcutter },
  };
}
