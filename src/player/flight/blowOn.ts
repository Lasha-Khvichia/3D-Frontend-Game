import { lerp, smoothStep } from "../../world/blend";
import { wandering } from "../../world/weather/weatherNoise";
import type { WeatherState } from "../../world/weather/weatherState";
import type { Air } from "./BroomFlight";

/** The share of the wind felt with the feet at the ground, and the metres up where all of it is. */
const AT_THE_GROUND = 0.35;
const FULL_AT = 120;
/** Metres a second of wind the broom holds its place against by itself. */
const HOLDS = 3;
/** Metres a second felt at which gusts begin to throw it about, and at which they throw it hardest. */
const ROUGH_FROM = 9;
const ROUGHEST = 18;
/** What the hardest gusts do: metres a second up and down, radians the wind veers, radians of roll. */
const HEAVES = 4;
const VEERS = 0.6;
const ROLLS = 0.45;
/** Real seconds from one gust to the next, for each of the three: never in step. */
const HEAVE_EVERY = 0.9;
const VEER_EVERY = 1.6;
const ROLL_EVERY = 0.7;
/** How rough the air inside a cloud is, against the hardest gusts: a white one, and a storm's. */
const CLOUD_ROUGH = 0.35;
const STORM_ROUGH = 1.3;
/** The share of its speed the heaviest rain or snow takes. */
const SOAKS = 0.3;
/** How quickly the air takes hold after take-off, per second. */
const TAKES_HOLD = 2;

/** Where the rider is in the weather. */
export type AirPlace = {
  /** Metres of air under the feet. */
  readonly clearance: number;
  readonly sheltered: boolean;
  /** How thick the cloud round the rider is, 0 to 1. */
  readonly inCloud: number;
  /** Metres a second at which the air round the rider rises, or sinks if negative (`risingAir.ts`). */
  readonly rises: number;
  /** The wind that keeps a rider inside the world, metres a second. */
  readonly edgeWind: Readonly<{ x: number; z: number }>;
};

/** Metres a second of wind felt with this much air under the feet. */
export function windFelt(wind: number, clearance: number): number {
  return wind * lerp(AT_THE_GROUND, 1, smoothStep(0, FULL_AT, clearance));
}

/**
 * What the weather does to the broom this step, written into `air`. The wind
 * carries it along, the harder the higher it flies; warm air going up takes it
 * up too; a storm's gusts heave, veer and roll it, and so does the air inside
 * any cloud; and rain slows it. Near the ground there is a third of the wind, so a storm can still be crossed low. `realSeconds` runs with the
 * clock, so the same moment always has the same gusts.
 */
export function blowOn(
  air: Air,
  weather: Readonly<WeatherState>,
  { clearance, sheltered, inCloud, rises, edgeWind }: AirPlace,
  realSeconds: number,
  seconds: number,
): void {
  const felt = sheltered ? 0 : windFelt(weather.wind, clearance);
  const churned = inCloud * lerp(CLOUD_ROUGH, STORM_ROUGH, weather.darkness);
  const rough = Math.max(smoothStep(ROUGH_FROM, ROUGHEST, felt), churned);
  const push = Math.max(0, felt - HOLDS);
  const heading = weather.heading + rough * VEERS * wandering(realSeconds / VEER_EVERY, 22);
  const hold = 1 - Math.exp(-TAKES_HOLD * seconds);
  air.x += (Math.sin(heading) * push + edgeWind.x - air.x) * hold;
  air.z += (Math.cos(heading) * push + edgeWind.z - air.z) * hold;
  air.y = rough * HEAVES * wandering(realSeconds / HEAVE_EVERY, 21) + (sheltered ? 0 : rises);
  air.roll = rough * ROLLS * wandering(realSeconds / ROLL_EVERY, 23);
  air.drag = sheltered ? 0 : SOAKS * weather.precipitation;
}
