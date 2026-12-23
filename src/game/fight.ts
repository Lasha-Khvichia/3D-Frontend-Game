import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { publishStats } from "../ui/bridge";
import { knockHarm, type Knocks } from "../player/knockHarm";
import type { World } from "./buildWorld";
import { hurtPlayer } from "./hurtPlayer";

/** Health a charge takes, and how hard and high it throws you. */
const GORE = 25;
const THROWN = 7;
const LIFTED = 3.2;
/** Metres a second at which running into something, or a fall, is heard, and the more that is loudest. */
const THUMPS_FROM = 6;
const LOUDEST = 16;

const FORWARD = Vector3.Forward();
const knocks: Knocks = { fall: 0, crash: 0, bolt: false };
let shownHealth = -1;

/**
 * One step of the fighting: your sword against the boars, theirs against you.
 *
 * Nothing lands while you are knocked out — the screen is going black and a
 * boar has nothing left to take. Health is told to the overlay in whole
 * points, and only when the number changes, never every step. Falls, crashes
 * on the broom and lightning take health here too.
 */
export function fight(world: World, seconds: number, struck: boolean): void {
  const { boars, health, blackout, player, dayNight } = world;
  const hours = dayNight.totalHours;
  const body = player.controller.bean.position;
  if (world.carrying.swordSwung) world.sound.deed("sword");
  if (struck && !blackout.out) {
    const facing = player.controller.camera.getDirection(FORWARD);
    if (boars.strike(world.eye, facing, hours) > 0) world.sound.deed("cut");
  }
  for (const gore of boars.update(seconds, body, hours)) {
    if (blackout.out) break;
    player.controller.knockBack(body.x - gore.fromX, body.z - gore.fromZ, THROWN, LIFTED);
    hurtPlayer(world, GORE);
  }
  takeKnocks(world);
  health.update(seconds);
  const whole = Math.ceil(health.current);
  if (whole !== shownHealth) {
    shownHealth = whole;
    publishStats({ health: whole });
  }
  blackout.update(seconds);
}

/** What the last step's fall, crash or lightning costs, and the thump of it. */
function takeKnocks(world: World): void {
  world.player.controller.takeKnocks(knocks);
  const harm = knockHarm(knocks);
  if (harm > 0) hurtPlayer(world, harm);
  // A fall onto the feet is heard as a landing until it hurts.
  const hard = harm > 0 ? Math.max(knocks.crash, knocks.fall) : knocks.crash;
  if (hard > THUMPS_FROM) {
    world.sound.deed("thump", Math.min(1, (hard - THUMPS_FROM) / LOUDEST + 0.3));
  }
}
