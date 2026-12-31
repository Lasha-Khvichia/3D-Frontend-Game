import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import { publishStats } from "../ui/bridge";
import { showNotice } from "../ui/notices";
import { REAL_SECONDS_PER_GAME_HOUR } from "../world/TimeOfDay";
import { ICE_HOLDS_A_PERSON } from "../world/weather/snow/ice/iceHour";
import type { World } from "./buildWorld";

/** Metres of ice more than the least that holds, from which it is worth no warning. */
const STURDY = 0.03;
/** Seconds a warning stays, and the least between two about thin ice. */
const WARNS_FOR = 4;
const WARNS_EVERY = 40;
/** Feet within this of the ice stand on it. */
const ON_IT = 0.1;
/** Metres of snow, and of ice, too thin to speak of. */
const NONE = 0.005;

let wasOnIce = false;
let sinceWarned = WARNS_EVERY;
let shown = "";

/** Tells the player of the ice under them, and the overlay how much snow and ice there is. */
export function tellWinter(world: World, seconds: number): void {
  if (seconds > 0) warnOfIce(world, seconds);
  const { snow } = world;
  const depth = snow.depthUnderFoot;
  const growth = snow.growthUnderFoot / REAL_SECONDS_PER_GAME_HOUR;
  const next = {
    snowDepth: depth < NONE ? 0 : Math.round(depth * 100),
    snowGrowth: Math.round(growth * 100_000) / 100,
    riverIce: thickness(snow.iceAt(0)),
    seaIce: thickness(snow.seaIceAt(0)),
  };
  const now = Object.values(next).join();
  if (now === shown) return;
  shown = now;
  publishStats(next);
}

/** Whole centimetres. */
const thickness = (metres: number): number => (metres < NONE ? 0 : Math.round(metres * 100));

/** Before the ice gives way under the player, and when it has. */
function warnOfIce({ player, winterGround }: World, seconds: number): void {
  const { controller } = player;
  const { x, y, z } = controller.bean.position;
  sinceWarned += seconds;
  const thick = winterGround.iceThicknessAt(x, z);
  const holds = thick >= ICE_HOLDS_A_PERSON;
  const feet = y - PLAYER_HEIGHT / 2;
  const onIt = holds && Math.abs(feet - winterGround.heightAt(x, z)) < ON_IT;
  if (wasOnIce && !holds && winterGround.waterDepthAt(x, z) > 0 && !controller.isFlying) {
    showNotice("The ice does not hold you here", WARNS_FOR);
  } else if (onIt && thick < ICE_HOLDS_A_PERSON + STURDY && sinceWarned > WARNS_EVERY) {
    sinceWarned = 0;
    showNotice("The ice is thin here", WARNS_FOR);
  }
  wasOnIce = onIt;
}
