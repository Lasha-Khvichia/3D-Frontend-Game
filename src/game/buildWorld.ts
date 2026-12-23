import type { Scene } from "@babylonjs/core/scene";
import { smokeWind } from "../world/fire/createSmokeParticles";
import { houseDistanceGroups } from "../world/houses/houseDistanceGroups";
import { serveWorldMap } from "../world/map/serveWorldMap";
import { Boulders } from "../world/rocks/Boulders";
import { treeDistanceGroup } from "../world/trees/treeDistanceGroup";
import { TreeWind } from "../world/trees/TreeWind";
import { Seasons } from "../world/seasons/Seasons";
import { terrainSoil } from "../world/terrain/terrainSoil";
import { LeafFall } from "../world/seasons/LeafFall";
import { Wildflowers } from "../world/seasons/Wildflowers";
import { Woodland } from "../world/trees/Woodland";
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
import { buildSound } from "./buildSound";
import { hearDeeds } from "./hearDeeds";
import { buildVillage } from "./buildVillage";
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
  const wind = new TreeWind(scene.getEngine());
  const woodland = new Woodland(scene, wind, dayNight.sunAndMoon, terrain);
  // Loose stones, built near the player; the god rays hear as they come and go.
  const boulders = new Boulders(scene, terrain, godRays, terrain.grid);

  // Lanterns go with their settlement: glass as far as the houses, iron as far as the trim.
  const houseGroups = houseDistanceGroups(houses, openings.doors, openings.windows, fires.hearths);
  houseGroups.bodies.push(...lanterns.groups.bodies);
  houseGroups.details.push(...lanterns.groups.details, ...barrels.groups);
  // The cobbled street goes with the village it paves.
  houseGroups.bodies.push({ x: -3, z: 30, radius: 60, nodes: [village.cobbles.mesh] });
  const trees = woodland.trees.map(treeDistanceGroup);
  const streaming = new WorldStreaming(scene, { terrain, boulders, trees, houses: houseGroups });

  // M opens the painted world map; it is drawn the first time, then kept.
  serveWorldMap(terrain, player.controller.bean, player.controller.camera);
  // Swim out to the end of the world and you are put back on the nearest beach.
  const worldEdge = new WorldEdge(terrain, terrain.grid.extent);

  // Grass keeps out of every stone, trunk, wall, barrel and road, shortening beside them.
  const blockers = blockGrass(houses, woodland, boulders, lanterns, barrels);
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
  const leafFall = new LeafFall(scene, woodland.trees);
  const seasons = new Seasons(woodland, grass, flowers, leafFall);

  const followers = [dayNight.light, sky, streaming, wind, grass, smokeWind, seasons];
  followers.push(village.nightLights);
  const weather = buildWeather(scene, land, houses, followers);
  weather.lightning.letDraw((strike) => drawLightning(strike, player.controller));
  creatures.boars.useSnow((x, z) => weather.snow.standsAt(x, z));
  // Fields: the soil keeps the grass off, so it shares that grid; the crops live by the weather.
  const farm = buildFarm(scene, land, blockers, weather.weather);
  // Snow off the boots and in at the doors, melting by the fires.
  const indoors = buildIndoorSnow(scene, land, village, weather);
  // Rain, wind, leaves, thunder, birds, crickets, creaks and footsteps, all made in code.
  const { hearths } = fires;
  const sound = buildSound(scene, land, houses, woodland.trees, hearths, weather, water);
  const { boars } = creatures;
  hearDeeds(sound.sound, { openings, fires, boars, farming: farm.farming, snow: weather.snow });
  return {
    ...land,
    ...water,
    ...village,
    flowers,
    leafFall,
    wind,
    woodland,
    seasons,
    boulders,
    ...farm,
    carrying,
    ...creatures,
    streaming,
    worldEdge,
    ...weather,
    ...indoors,
    ...sound,
  };
}
