import { KIND_LOOKS, type WeatherKind } from "../weather/weatherKinds";
import { kindAt, type WeatherMoment } from "../weather/sampleWeather";
import { baseWindAt } from "../weather/weatherWind";

/** How much harder a storm's own wind works the sea than a steady wind of the same speed. */
const STORM_PUSH = 1.5;
/** Metres of wave per (metre a second of wind) squared: Pierson and Moskowitz's full sea, 0.21 / g. */
const HEIGHT_PER_WIND_SQUARED = 0.0214;
/** Metres from trough to crest: the sea is never quite flat, and never higher than this. */
const FLATTEST = 0.07;
const HIGHEST = 7;
/** Game hours the sea takes to rise to a wind and to fall after it: about 75 real seconds. */
const LAG_HOURS = 1.5;

const moment: WeatherMoment = { kind: "clear", hail: false };

/** The wind that works the sea in one hour, metres a second. */
function drivingWind(hour: number, held: WeatherKind | null): number {
  const brought = KIND_LOOKS[held ?? kindAt(hour, moment).kind].wind;
  return Math.max(0, baseWindAt(hour + 0.5) + (brought > 0 ? brought * STORM_PUSH : brought));
}

/**
 * How high the sea runs, in metres from trough to crest (the mean of its
 * highest third, as sailors give it).
 *
 * Worked out from the date like the weather that makes it, so nothing is
 * stored and a loaded game has the same sea. The hours round now are weighed
 * together: the swell comes up a little before a storm and dies down after it,
 * and its gusts never shake the sea. `held` is a weather held from the menu.
 */
export function seaHeightAt(totalHours: number, held: WeatherKind | null): number {
  let wind = 0;
  let weights = 0;
  const first = Math.floor(totalHours - LAG_HOURS);
  for (let hour = first; hour <= totalHours + LAG_HOURS; hour += 1) {
    const weight = 1 - Math.abs(hour + 0.5 - totalHours) / LAG_HOURS;
    if (weight <= 0) continue;
    wind += drivingWind(Math.max(0, hour), held) * weight;
    weights += weight;
  }
  const steady = weights > 0 ? wind / weights : 0;
  return Math.min(HIGHEST, Math.max(FLATTEST, HEIGHT_PER_WIND_SQUARED * steady * steady));
}
