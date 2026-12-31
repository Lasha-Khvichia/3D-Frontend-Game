import { smoothStep } from "../../world/blend";

const KMH = 3.6;
/** Kilometres an hour under which moving air takes no more warmth than still air. */
const HARDLY_MOVING = 4.8;
/** Degrees up to which wind chills as the winter's formula has it, and from which it does not. */
const CHILLS_TO = 10;
const CHILLS_NO_MORE = 26;
/** Degrees that wet clothes cost, and more of them in the wind, up to so many metres a second. */
const WET_COSTS = 5;
const WET_IN_WIND = 0.35;
const WIND_AT_MOST = 20;
/** Degrees that full sun and a run are worth. */
const SUN_WARMS = 6;
const RUN_WARMS = 7;
/** Water takes warmth some twenty-five times as fast as air does: as many degrees colder does the same. */
const WATER_COSTS = 17;
/** Degrees that legs deep in snow cost. */
const SNOW_COSTS = 5;
/** How much the feet, the waist and the face have to say. */
const FEET = 0.25;
const WAIST = 0.4;
const FACE = 0.35;

/** Everything round a body that warms it or cools it. */
export type Surroundings = {
  /** Degrees of the air at each height. */
  readonly feet: number;
  readonly waist: number;
  readonly face: number;
  /** Metres a second of air past the body, by the wind and by its own speed. */
  readonly wind: number;
  /** 0 dry to 1 soaked clothes. */
  readonly wet: number;
  /** Degrees that the shine of a fire adds. */
  readonly fire: number;
  /** 0 to 1: how much of a high sun falls on the body. */
  readonly sun: number;
  /** 0 standing, 0.5 walking, 1 running. */
  readonly effort: number;
  /** Degrees of the water the body swims in, or null out of it. */
  readonly water: number | null;
  /** 0 to 1: how much of the legs stands in snow. */
  readonly snow: number;
};

/** What it feels like, in degrees of still, dry air. */
export function feltTemperature(at: Surroundings): number {
  const worked = RUN_WARMS * at.effort;
  if (at.water !== null) return at.water - WATER_COSTS + worked;
  const air = FEET * at.feet + WAIST * at.waist + FACE * at.face;
  const wind = Math.min(WIND_AT_MOST, at.wind);
  const soaked = at.wet * (WET_COSTS + WET_IN_WIND * wind) * (1 - smoothStep(15, 30, air));
  return (
    windChill(air, wind) - soaked + at.fire + SUN_WARMS * at.sun + worked - SNOW_COSTS * at.snow
  );
}

/** The wind-chill index of Canada and the United States, 2001, eased out over warmer air. */
function windChill(air: number, wind: number): number {
  const kmh = wind * KMH;
  if (kmh <= HARDLY_MOVING || air >= CHILLS_NO_MORE) return air;
  const cold = Math.min(air, CHILLS_TO);
  const power = kmh ** 0.16;
  const feels = 13.12 + 0.6215 * cold - 11.37 * power + 0.3965 * cold * power;
  return air + Math.min(0, feels - cold) * (1 - smoothStep(CHILLS_TO, CHILLS_NO_MORE, air));
}
