import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { publishPrompt } from "../ui/bridge";
import { cloudShadowField } from "../world/sky/cloudShadowField";
import { wetField } from "../world/weather/wet/wetField";
import type { World } from "./buildWorld";
import { runNotices } from "../ui/notices";
import { runSpeech } from "../ui/spokenWords";
import { aimShadows } from "./aimShadows";
import { feelTheAir } from "./feelTheAir";
import { liveTheirDay } from "./liveTheirDay";
import { fight } from "./fight";
import { rideBroom } from "./rideBroom";
import { tellWinter } from "./tellWinter";
import { weighDown } from "./weighDown";
import { workTheField } from "./workTheField";
import { workTheGround } from "./workTheGround";

const FORWARD = Vector3.Forward();

/**
 * One simulation step of the whole world, every system in its order.
 *
 * `GameRuntime.setSimulationStep` takes a single function, so every system's
 * per-step update is called from here. A new system means a new line here.
 */
export function stepWorld(world: World, seconds: number): void {
  const { dayNight, player, eye, sky, godRays, grass, nearDetail } = world;
  dayNight.advance(seconds);
  const hours = dayNight.totalHours;
  world.weather.update(hours);
  world.forecast.update(hours);
  world.wet.update(hours, seconds);
  world.snow.update(hours, nearDetail.shown > 0);
  world.terrain.detail.setSnow(world.snow.deepest);
  world.roofSnow.update();
  world.crops.update(hours);
  const sunUp = dayNight.sunAndMoon.sunHeight;
  world.seasons.update(seconds, hours, eye, world.snow.depthUnderFoot, sunUp);
  grass.setSnowDepth(world.snow.depthUnderFoot);
  world.lightning.update(hours, seconds);
  // Before the player's own update, which clears any key press nothing took.
  const { controller } = player;
  const { isFlying } = controller;
  const keys = player.takeItemKeys();
  const struck = world.carrying.update(seconds, keys, player.walkShare(), isFlying);
  rideBroom(world, seconds);
  publishPrompt(workTheGround(world, seconds));
  fight(world, seconds, struck);
  weighDown(world, seconds);
  // The sea first, so a swimmer rides the wave that is there now.
  world.waves.update(seconds, hours, world.weather, eye);
  player.update(seconds);
  world.splashes.update(seconds, wetField.rain);
  world.worldEdge.update(controller);
  runNotices(seconds);
  runSpeech(seconds);
  nearDetail.update(seconds, eye);
  world.bodyBroom.update();
  world.airStreaks.update(seconds, controller.flight);
  aimShadows(world);
  world.strides.update(seconds);
  world.snow.follow(seconds);
  world.streaming.update(eye);
  world.falling.update(eye);
  sky.update(seconds, eye);
  godRays.setCloudCover(sky.sunlightThrough);
  world.terrainShade.update(cloudShadowField.toward, eye);
  const aloft = controller.isFlying ? controller.flight.clearance : 0;
  world.miniMap.update(
    seconds,
    controller.bean,
    player.wantsOverheadMap(),
    dayNight.sunAndMoon,
    aloft,
  );
  world.landBelow.update(seconds, aloft, world.weather.state);
  godRays.update(dayNight.sunAndMoon.sunDirection);
  world.fires.update(seconds, eye);
  world.fireShadows.update(world.fires.houseInside);
  liveTheirDay(world, seconds);
  feelTheAir(world, seconds);
  world.indoorSnow.update(seconds, hours, world.fires.houseInside);
  tellWinter(world, seconds);
  lightTheNight(world, seconds);
  world.wind.update(seconds);
  world.barrels.update(eye);
  world.farming.soil.update(eye);
  world.cropPlants.update(seconds, eye);
  grass.update(seconds, eye, nearDetail.shown);
}

/** Lanterns, lit windows and the one the player is carrying. */
function lightTheNight(world: World, seconds: number): void {
  const { dayNight, eye, carrying } = world;
  const { sunHeight } = dayNight.sunAndMoon;
  const hour = dayNight.currentHour;
  const home = world.fires.houseInside;
  world.nightLights.update(seconds, hour, sunHeight, eye, home, carrying.lanternAt, carrying.flame);
}

/**
 * The world as it stands at the opening moment, shown before any step runs:
 * the game opens paused. Call it after the settings, which carry the render
 * distance, so the first frame is a finished world rather than one filling in
 * round the player.
 */
export function showOpeningWorld(world: World): void {
  world.streaming.prime(world.eye);
  world.farming.prime(world.eye);
  world.barrels.update(world.eye);
  // At its own place the patch has a corner at the player's feet, and the first step moved it all.
  world.grass.prime(world.eye);
  // Drawn where they stand: the game opens paused, and no step has run yet.
  world.boars.update(0, world.player.controller.bean.position, world.dayNight.totalHours);
  world.falling.update(world.eye);
  showWorldNow(world);
  // Where the first step would put them. Without it the menu showed the
  // mini-map over the island's middle, unlit hearths and no tree shadows, and
  // Resume built the shaders for all of them at once.
  const { controller } = world.player;
  aimShadows(world);
  world.miniMap.update(0, controller.bean, false, world.dayNight.sunAndMoon, 0);
  world.fires.update(0, world.eye);
  world.fireShadows.update(world.fires.houseInside);
  liveTheirDay(world, 0);
  feelTheAir(world, 0);
  workTheField(world, controller.camera.getDirection(FORWARD), false);
}

/**
 * Everything the clock decides, brought up to date at once: at the opening,
 * and when the menu moves the time, the date or the weather while paused.
 */
export function showWorldNow(world: World): void {
  const { dayNight, eye } = world;
  const hours = dayNight.totalHours;
  world.weather.update(hours);
  world.forecast.update(hours);
  world.wet.update(hours, 0);
  world.snow.update(hours, true);
  world.player.controller.riseOutOfSnow();
  world.terrain.detail.setSnow(world.snow.deepest);
  world.roofSnow.update();
  world.crops.update(hours);
  world.cropPlants.update(0, eye);
  world.seasons.update(0, hours, eye, world.snow.depthUnderFoot, dayNight.sunAndMoon.sunHeight);
  world.grass.setSnowDepth(world.snow.depthUnderFoot);
  world.waves.update(0, hours, world.weather, eye);
  world.waves.present(1, eye);
  world.terrainShade.update(dayNight.sunAndMoon.sunDirection, eye);
  feelTheAir(world, 0);
  weighDown(world, 0);
  tellWinter(world, 0);
  lightTheNight(world, 0);
  liveTheirDay(world, 0);
  // Where they are: no frame of play has put them there yet, and a new game opens where they were made.
  world.villagers.present(1);
  dayNight.refresh();
  world.sky.repaint();
}
