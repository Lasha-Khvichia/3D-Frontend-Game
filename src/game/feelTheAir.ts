import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import { windFelt } from "../player/flight/blowOn";
import { smoothStep } from "../world/blend";
import { waterTemperature } from "../world/calendar/climate";
import { liftSmoke } from "../world/fire/createSmokeParticles";
import { SEA_LEVEL } from "../world/terrain/terrainConstants";
import { isUnderWater } from "../world/UnderwaterFog";
import { ABOVE_THE_SEA } from "../world/weather/snow/ice/iceShaders";
import { wetField } from "../world/weather/wet/wetField";
import type { World } from "./buildWorld";
import { sufferCold } from "./sufferCold";

/** Metres a second on foot that is as hard as running gets, and the seconds a body takes to feel it. */
const RUNNING = 8;
const FEELS_IT = 2;
/** The sun's height, as the sine of its angle, from which it warms as much as it ever does. */
const HIGH_SUN = 0.75;
/** Metres of snow under which the ground is white. */
const WHITE = 0.04;
/** Metres of snow round the legs that chills them as much as it can: to the hips. */
const TO_THE_HIPS = 0.8;
/** Metres a second past the face at which breath is torn away unseen. */
const TEARS_AWAY = 9;

const FORWARD = Vector3.Forward();
const facing = new Vector3();
const stoodAt = new Vector3();
let effort = 0;

/**
 * One step of the warmth of things: the air in the houses, the air where the
 * player is, how warm that leaves them, and what can be seen of it. After the
 * player, the fires and the doors have moved. With no seconds it only brings
 * all of it up to the clock.
 */
export function feelTheAir(world: World, seconds: number): void {
  const { airHere, houseAir, dayNight, weather, eye, sky, snow, player } = world;
  const { flight } = player.controller;
  const clearance = player.controller.isFlying ? flight.clearance : 0;
  houseAir.update(dayNight.totalHours, weather.state);
  airHere.update(eye, {
    totalHours: dayNight.totalHours,
    weather: weather.state,
    aloft: weather.aloft,
    clearance,
    sunHeight: dayNight.sunAndMoon.sunHeight,
    wet: wetField.wet,
    snow: Math.min(1, snow.depthUnderFoot / WHITE),
    column: clearance > 0 ? sky.weather.columnOver(eye) : 0,
    inCloud: sky.weather.thicknessAt(eye),
  });
  liftSmoke(houseAir.outside, airHere.stillness);
  warmTheBody(world, seconds, clearance);
  sufferCold(world, seconds);
  showTheAir(world, seconds);
}

/** What the air, the wind, the sun, the fire and the water do to the player this step. */
function warmTheBody(world: World, seconds: number, clearance: number): void {
  const { airHere, houseAir, bodyWarmth, dayNight, weather, eye, sky, player } = world;
  const { controller } = player;
  const { face, waist, feet, house } = airHere;
  work(eye, seconds, controller.isFlying);
  const covered = house >= 0 || world.falling.shelter.covers(eye.x, eye.z, eye.y);
  const { aloft } = weather;
  const shone = world.terrainShade.lightAt(eye.x, eye.z, eye.y) * sky.sunlightThrough;
  const around = {
    ...{ face, waist, feet, effort },
    wind: covered ? 0 : windFelt(aloft.wind, clearance) + controller.airSpeed,
    fire: houseAir.shineAt(house, eye),
    sun: covered ? 0 : shone * smoothStep(0, HIGH_SUN, dayNight.sunAndMoon.sunHeight),
    water: controller.isSwimming ? waterRound(world) : null,
    snow: controller.isFlying ? 0 : snowRound(world),
  };
  bodyWarmth.update(seconds, around, {
    falling: covered ? 0 : aloft.precipitation,
    isSnow: aloft.form === "snow",
    inCloud: sky.weather.thicknessAt(eye),
  });
}

/** Degrees of the water round a swimmer: the sea has cooled by its depth, a river follows the year. */
function waterRound({ terrain, snow, waves, dayNight, eye }: World): number {
  const isSea = terrain.waterSurfaceAt(eye.x, eye.z) <= SEA_LEVEL + ABOVE_THE_SEA;
  if (isSea) return snow.seaWaterAt(waves.depthAt(eye.x, eye.z));
  return Math.max(0, waterTemperature(dayNight.totalHours));
}

/** 0 to 1: how much of the legs stands in snow. */
function snowRound({ snow, eye }: World): number {
  if (!snow.isLying) return 0;
  return Math.min(1, snow.footing.gripsAt(eye.x, eye.z, eye.y - PLAYER_HEIGHT / 2) / TO_THE_HIPS);
}

/** How hard the legs are working, from how fast the body goes on foot. */
function work(eye: Vector3, seconds: number, isCarried: boolean): void {
  const went = Math.hypot(eye.x - stoodAt.x, eye.z - stoodAt.z);
  stoodAt.copyFrom(eye);
  if (seconds <= 0) return;
  const pace = isCarried ? 0 : Math.min(1, went / seconds / RUNNING);
  effort += (pace - effort) * Math.min(1, seconds / FEELS_IT);
}

/** Dust in the firelight, mist at a door, breath: the warm and the cold, for the eye. */
function showTheAir(world: World, seconds: number): void {
  const { airHere, roomDust, doorMist, breath, eye, player, blackout } = world;
  const { controller } = player;
  const { camera } = controller;
  roomDust.update(airHere.house, camera.position);
  doorMist.update(eye);
  camera.getDirectionToRef(FORWARD, facing);
  const breathes =
    !blackout.out &&
    controller.airSpeed < TEARS_AWAY &&
    !isUnderWater(world.winterGround, camera.position);
  breath.update(seconds, camera.position, facing, airHere.face, effort, breathes);
}
