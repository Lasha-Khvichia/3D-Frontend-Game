import { blowOn, windFelt } from "../player/flight/blowOn";
import { CEILING } from "../player/flight/broomSpeeds";
import { FOUND_ABOVE } from "../player/flight/drawLightning";
import { CLOUD_TOP } from "../world/sky/cloudLayer";
import { SEA_LEVEL } from "../world/terrain/terrainConstants";
import { isUnderWater } from "../world/UnderwaterFog";
import type { World } from "./buildWorld";

/** Real seconds in a game hour: gusts run on the clock, like the rest of the weather. */
const REAL_SECONDS = 50;
/** Seconds the first flight tells you its keys. */
const TELLS_KEYS = 12;
/** Metres a second of a fall worth catching. */
const FALLING = 14;
/** Metres a second of the wind at the edge of the world that is worth a word. */
const TURNED_BACK = 5;
/** Kilometres an hour in a metre a second, and the steps the rocket's speed is told in. */
const KMH = 3.6;
const TOLD_IN = 100;
/** Metres under the ceiling at which a flier is told of it, and over the open sky's floor. */
const THIN_FROM = 60;
const AT_THE_FLOOR = 15;
/** Metres a second of rising air worth a word. */
const LIFTS = 1.8;
/** Metres a second of wind the broom can hardly fly against. */
const TOO_STRONG = 13;

/**
 * One step of the broom: `B`, or a click with it in hand, takes off and gets
 * off, and the weather takes hold of it in the air. Runs before the player's
 * own update, which flies it.
 */
export function rideBroom(world: World, seconds: number): void {
  const { player, carrying, dayNight, falling, weather, eye } = world;
  const { controller } = player;
  const { flight } = controller;
  const was = flight.isFlying;
  const clicked = !was && carrying.clicked && carrying.inHand === "broom";
  if ((player.takeBroomKey() || clicked) && (was || canTakeOff(world))) controller.toggleBroom();
  if (flight.isFlying !== was) world.sound.deed("mount", was ? 0.5 : 1);
  if (!flight.isFlying) return;
  if (flight.lit) world.sound.deed("ignite");
  if (flight.boomed) world.sound.deed("boom");
  const { velocity } = flight;
  flight.room = world.worldEdge.roomAhead(eye, velocity.x, velocity.z);
  flight.floor = world.worldEdge.floorAt(eye);
  const place = {
    clearance: flight.clearance,
    sheltered: falling.shelter.covers(eye.x, eye.z, eye.y),
    inCloud: world.sky.weather.thicknessAt(eye),
    rises: world.airHere.rises,
    edgeWind: world.worldEdge.windAt(eye),
  };
  blowOn(flight.air, weather.aloft, place, dayNight.totalHours * REAL_SECONDS, seconds);
}

/** With the broom on you, awake, and your head out of the water. */
function canTakeOff({ blackout, carrying, player, winterGround }: World): boolean {
  if (blackout.out || !carrying.has("broom")) return false;
  return !isUnderWater(winterGround, player.controller.camera.position);
}

/** What to tell a flier, or somebody falling; null with the feet on something. */
export function broomWords(world: World): string | null {
  const { controller } = world.player;
  const { flight } = controller;
  if (!flight.isFlying) {
    if (flight.isDead) return "Lightning! The broom is dead for a moment";
    if (controller.airSpeed < FALLING || !world.carrying.has("broom")) return null;
    return "B: catch yourself on the broom";
  }
  const edgeWind = world.worldEdge.windAt(world.eye);
  if (Math.hypot(edgeWind.x, edgeWind.z) > TURNED_BACK) {
    return "The wind turns you back. There is only sea out there";
  }
  if (flight.isRocket) {
    const told = Math.round((flight.velocity.length() * KMH) / TOLD_IN) * TOLD_IN;
    return `Rocket: ${told} km/h. Let go of Alt to slow down`;
  }
  const { wind } = world.weather.aloft;
  const { y } = world.eye;
  const inStorm = world.weather.state.kind === "thunderstorm" && y < CLOUD_TOP;
  if (inStorm && flight.clearance > FOUND_ABOVE) {
    return "Lightning strikes what is high. Fly low, or over the clouds";
  }
  if (y - SEA_LEVEL > CEILING - THIN_FROM) return "The air is too thin to climb higher";
  if (y < world.worldEdge.floorAt(world.eye) + AT_THE_FLOOR) {
    return "The air holds you up here. There is only sea below";
  }
  if (windFelt(wind, flight.clearance) > TOO_STRONG) {
    return "The wind is stronger than the broom. It is weaker near the ground";
  }
  if (flight.flights > 1 || flight.aloft > TELLS_KEYS) {
    return world.airHere.rises > LIFTS ? "Warm air is rising here. It lifts you" : "";
  }
  return "W: fly where you look, Space: up, Shift: down, S: brake, B: get off. Alt: faster, Alt + Z: rocket";
}
