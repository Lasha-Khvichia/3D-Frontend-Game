import type { Scene } from "@babylonjs/core/scene";
import { CropField } from "../world/farm/crops/CropField";
import { CropPlants } from "../world/farm/crops/CropPlants";
import { Farming } from "../world/farm/Farming";
import { cellXOf, cellZOf, middleOf } from "../world/farm/tilledField";
import type { GrassBlockerGrid } from "../world/GrassBlockerGrid";
import { SEA_LEVEL } from "../world/terrain/terrainConstants";
import type { Weather } from "../world/weather/Weather";
import type { Land } from "./buildLand";

/**
 * The fields: the soil, what is sown in it, and the plants that are drawn.
 * Built after the weather, which is what the crops grow by.
 */
export function buildFarm(
  scene: Scene,
  { dayNight, godRays, grass, terrain }: Land,
  blockers: GrassBlockerGrid,
  weather: Weather,
) {
  const { sunAndMoon } = dayNight;
  const farming = new Farming(scene, terrain, grass, blockers);
  const crops = new CropField(
    (square) => terrain.heightAt(middleOf(cellXOf(square)), middleOf(cellZOf(square))) - SEA_LEVEL,
    (hour) => weather.heldDuring(hour),
  );
  const cropPlants = new CropPlants(scene, terrain, crops, (mesh, casts) => {
    if (casts) sunAndMoon.addShadowCaster(mesh);
    // Like the grass: no plant is big enough to hide the sun or its halo.
    godRays.excludeFromOcclusion(mesh);
    sunAndMoon.glow.exclude(mesh);
  });
  weather.addListener(cropPlants);
  return { farming, crops, cropPlants };
}
