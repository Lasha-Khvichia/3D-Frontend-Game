import { carriedKilos } from "../items/carriedWeight";
import type { Coldness } from "../player/warmth/BodyWarmth";
import { publishStats } from "../ui/bridge";
import { showNotice } from "../ui/notices";
import type { SnowStop } from "../world/weather/snow/deep/SnowFooting";
import type { World } from "./buildWorld";

/** Kilograms of the player in their clothes and boots, and of a cubic metre of shovelled snow. */
const BODY = 75;
const SHOVELLED = 200;
/** Seconds of pushing at snow that does not give before a word about it, how long it stays, and the least between two. */
const PUSHES_FOR = 0.6;
const WARNS_FOR = 5;
const WARNS_EVERY = 25;

let pushed = 0;
let sinceWarned = WARNS_EVERY;
let shown = "";

/**
 * What the player weighs with all they carry, and what that comes to in the
 * snow. Before the player moves: the snow carries them by it in this step.
 * Every kilo carried, and a body stiff with cold, leave the legs less to push with.
 */
export function weighDown(world: World, seconds: number): void {
  const { carrying, player, snow, eye } = world;
  const { controller } = player;
  const { footing } = snow;
  if (seconds > 0) warnOfDeepSnow(footing.stoppedBy, world.bodyWarmth.coldness, seconds);
  const kilos = BODY + carriedKilos(carrying.inventory) + carrying.shovel.load * SHOVELLED;
  footing.bear(kilos, Math.sqrt(BODY / kilos) * controller.vigourLeft);
  const next = {
    weight: Math.round(kilos),
    snowSinks: Math.round(footing.sinksAt(eye.x, eye.z) * 100),
  };
  const now = Object.values(next).join();
  if (now === shown) return;
  shown = now;
  publishStats(next);
}

function warnOfDeepSnow(stop: SnowStop, coldness: Coldness, seconds: number): void {
  pushed = stop ? pushed + seconds : 0;
  sinceWarned += seconds;
  if (pushed < PUSHES_FOR || sinceWarned < WARNS_EVERY) return;
  sinceWarned = 0;
  if (stop === "wall") showNotice("The snow is too high to climb. Dig steps, or fly", WARNS_FOR);
  else if (coldness === "cold" || coldness === "freezing")
    showNotice("You are too cold for snow this deep. Dig a way, or fly", WARNS_FOR);
  else showNotice("You carry too much for snow this deep. Dig a way, or fly", WARNS_FOR);
}
