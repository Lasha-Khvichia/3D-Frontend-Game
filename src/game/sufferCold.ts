import type { Coldness } from "../player/warmth/BodyWarmth";
import { publishStats } from "../ui/bridge";
import { showNotice } from "../ui/notices";
import type { World } from "./buildWorld";

/** The share of their pace that a body stiff with cold still walks at. */
const PACE: Record<Coldness, number> = { warm: 1, chilly: 1, cold: 0.88, freezing: 0.75 };
/** Health a second that freezing takes, and what it always leaves: the cold alone puts nobody down. */
const FREEZING_COSTS = 0.9;
const LEAVES = 20;
/** Seconds a warning stays, and the least between two of the same. */
const WARNS_FOR = 5;
const WARNS_EVERY = 60;
/** Clothes wetter than this are worth a word. */
const SOAKED = 0.35;
/** Degrees between the face and the feet from which the overlay tells both. */
const LAYERED = 2;

const ORDER: readonly Coldness[] = ["warm", "chilly", "cold", "freezing"];
let was: Coldness = "warm";
let sinceWarned = WARNS_EVERY;
let shown = "";

/** What being cold does to the player, and what the overlay is told of it. */
export function sufferCold(world: World, seconds: number): void {
  const { bodyWarmth, health, blackout, player } = world;
  const { coldness } = bodyWarmth;
  player.controller.setVigour(PACE[coldness]);
  if (seconds > 0 && !blackout.out) {
    if (coldness === "freezing") health.wear(FREEZING_COSTS * seconds, LEAVES);
    // Too cold to heal, before it is cold enough to harm.
    else if (coldness === "cold") health.wear(0, 0);
    warn(coldness, bodyWarmth.wet > SOAKED, seconds);
  }
  tell(world);
}

/** Once on getting colder, not on warming up again through the same place. */
function warn(coldness: Coldness, isWet: boolean, seconds: number): void {
  sinceWarned += seconds;
  const colder = ORDER.indexOf(coldness) > ORDER.indexOf(was);
  was = coldness;
  if (!colder || coldness === "chilly") return;
  if (coldness === "cold" && sinceWarned < WARNS_EVERY) return;
  sinceWarned = 0;
  if (coldness === "freezing") showNotice("You are freezing. Find a fire", WARNS_FOR);
  else if (isWet) showNotice("You are wet and cold. A fire will dry you", WARNS_FOR);
  else showNotice("You are getting cold. A fire will warm you", WARNS_FOR);
}

/** In whole degrees and steps of two in the hundred, and only when one of them changes. */
function tell({ airHere, bodyWarmth }: World): void {
  const { face, feet, house } = airHere;
  const layered = house >= 0 && Math.abs(face - feet) >= LAYERED;
  const next = {
    airTemperature: Math.round(face),
    floorTemperature: layered ? Math.round(feet) : null,
    feltTemperature: Math.round(bodyWarmth.felt),
    bodyWarmth: Math.round(bodyWarmth.warmth * 50) * 2,
    isWet: bodyWarmth.wet > SOAKED,
  };
  const now = Object.values(next).join();
  if (now === shown) return;
  shown = now;
  publishStats(next);
}
