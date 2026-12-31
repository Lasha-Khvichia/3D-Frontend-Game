import type { Scene } from "@babylonjs/core/scene";
import { smokeWind } from "../world/fire/createSmokeParticles";
import { houseDistanceGroups } from "../world/houses/houseDistanceGroups";
import { serveWorldMap } from "../world/map/serveWorldMap";
import { serveLandBelow } from "../world/overview/serveLandBelow";
import { Forest } from "../world/forest/Forest";
import { Boulders } from "../world/rocks/Boulders";
import { TreeWind } from "../world/trees/TreeWind";
import { Seasons } from "../world/seasons/Seasons";
import { terrainSoil } from "../world/terrain/terrainSoil";
import { LeafFall } from "../world/seasons/LeafFall";
import { Wildflowers } from "../world/seasons/Wildflowers";
import { WorldEdge } from "../world/WorldEdge";
import { WorldStreaming } from "../world/WorldStreaming";
import { Carrying } from "../items/Carrying";
import { drawLightning } from "../player/flight/drawLightning";
import { STARTING_KIT } from "../items/startingKit";
import { blockGrass } from "./blockGrass";
import { buildCreatures } from "./buildCreatures";
import { buildFarm } from "./buildFarm";
import { buildIndoorSnow } from "./buildIndoorSnow";
import { buildHeightGrid } from "../world/terrain/buildHeightGrid";
import { chosenWorld } from "./chosenWorld";
import { buildLand } from "./buildLand";
import { buildPeople } from "./buildPeople";
import { buildSound } from "./buildSound";
import { hearDeeds } from "./hearDeeds";
import { buildVillage } from "./buildVillage";
import { buildWarmth } from "./buildWarmth";
import { buildWater } from "./buildWater";
import { buildWeather } from "./buildWeather";
import { enterStage } from "./loadingStages";

export type World = Awaited<ReturnType<typeof buildWorld>>;

/**
 * Builds the whole world and wires its systems to each other: the land and
 * sky, the village, the woods and stones, what is shown by distance, and the
 * weather. `stepWorld` runs what this builds. `savedHours` is the saved
 * game's clock, or null for a new game: the world is built at that hour.
 * Between its parts the loading screen is told, and painted (`enterStage`).
 */
export async function buildWorld(
  scene: Scene,
  canvas: HTMLCanvasElement,
  savedHours: number | null,
) {
  await enterStage("land");
  // Grown in workers, so the loading screen keeps moving while it is.
  const grid = await buildHeightGrid(chosenWorld());
  const land = buildLand(scene, canvas, savedHours, grid);
  const { terrain, dayNight, godRays, grass, player, sky } = land;
  // The sea's waves, and the water the player stirs.
  const water = buildWater(scene, land);
  await enterStage("village");
  const village = buildVillage(scene, land);
  const { houses, openings, fires, lanterns, barrels } = village;

  await enterStage("woods");
  const wind = new TreeWind();
  // Loose stones, built near the player; the god rays hear as they come and go.
  const boulders = new Boulders(scene, terrain, godRays, terrain.grid);

  // Every tree, planted round the player and round the stones; sun and moon shine through them.
  const forest = new Forest(scene, {
    ...{ terrain, stones: boulders.known, shadows: dayNight.sunAndMoon, wind },
    made: (meshes) => {
      for (const mesh of meshes) {
        godRays.excludeFromOcclusion(mesh);
        dayNight.sunAndMoon.glow.exclude(mesh);
      }
    },
  });

  // Lanterns go with their settlement: glass as far as the houses, iron as far as the trim.
  const houseGroups = houseDistanceGroups(houses, openings.doors, openings.windows, fires.hearths);
  houseGroups.bodies.push(...lanterns.groups.bodies);
  houseGroups.details.push(...lanterns.groups.details, ...barrels.groups);
  houseGroups.details.push(village.woodcutter.yard.group);
  houseGroups.bodies.push(...village.roofSnow.groups);
  // The cobbled street goes with the village it paves.
  houseGroups.bodies.push({ x: -3, z: 30, radius: 60, nodes: [village.cobbles.mesh] });
  const streaming = new WorldStreaming(scene, {
    ...{ terrain, boulders, forest, houses: houseGroups },
  });

  // M opens the painted world map; it is drawn the first time, then kept.
  serveWorldMap(terrain, player.controller.bean, player.controller.camera, land.miniMap);
  // And the land as a flier sees it from high up, painted the same way.
  void serveLandBelow(terrain.grid, land.landBelow);
  // Swim out to the end of the world and you are put back on the nearest beach.
  const worldEdge = new WorldEdge(terrain, terrain.grid.extent);

  // Grass keeps out of every stone, trunk, wall, barrel and road, shortening beside them.
  const { yard } = village.woodcutter;
  const blockers = blockGrass(houses, boulders, lanterns, barrels, yard);
  grass.setBlockers(blockers);
  // Stones found later, on a bigger world's far tiles, join that grid one by one.
  boulders.keepGrassOff(blockers, grass);

  await enterStage("life");
  const carrying = new Carrying(scene, player.controller.camera, godRays);
  carrying.topUp(STARTING_KIT);
  const creatures = buildCreatures(scene, terrain, dayNight.sunAndMoon);

  // The growing year: leaf colour, bare winter branches, the grass's colour, flowers.
  const soil = terrainSoil(terrain);
  const flowers = new Wildflowers(scene, soil, (x, z) => blockers.grassLeftAt(x, z));
  const leafFall = new LeafFall(scene, forest.nearby);
  const seasons = new Seasons(forest, grass, flowers, leafFall);

  const followers = [sky, wind, grass, smokeWind, seasons, village.nightLights];
  // What a flier leaves below: the grey light, and the fog.
  const watchers = [dayNight.light, streaming];
  const weather = buildWeather(scene, land, houses, followers, watchers);
  weather.lightning.letDraw((strike) => drawLightning(strike, player.controller));
  creatures.boars.settleIn({
    snowOver: (x, z) => weather.snow.standsAt(x, z),
    keepOffTrunks: forest.keepOffTrunks,
  });
  // Fields: the soil keeps the grass off, so it shares that grid; the crops live by the weather.
  const farm = buildFarm(scene, land, blockers, weather.weather);
  // Snow off the boots and in at the doors, melting by the fires.
  const indoors = buildIndoorSnow(scene, land, village, weather);
  // Who lives in the village, and the day each of them has.
  const people = buildPeople(scene, land, village, weather);
  // How warm the air is round the player, and what it does to them.
  const warmth = buildWarmth(scene, land, village);
  // Rain, wind, leaves, thunder, birds, crickets, creaks and footsteps, all made in code.
  const { hearths } = fires;
  const sound = buildSound(scene, land, houses, forest.nearby, hearths, weather, water);
  const { boars } = creatures;
  const { villagers } = people;
  hearDeeds(sound.sound, {
    ...{ openings, fires, boars, villagers },
    ...{ farming: farm.farming, snow: weather.snow },
  });
  return {
    ...land,
    ...water,
    ...village,
    flowers,
    leafFall,
    wind,
    forest,
    seasons,
    boulders,
    ...farm,
    carrying,
    ...creatures,
    streaming,
    worldEdge,
    ...weather,
    ...indoors,
    ...warmth,
    ...people,
    ...sound,
  };
}
