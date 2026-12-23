import { KIND_LOOKS, type WeatherKind } from "../../weather/weatherKinds";
import { kindAt, type WeatherMoment } from "../../weather/sampleWeather";
import { weatherTemperature } from "../../weather/weatherTemperature";

/** One hour of weather, as a crop feels it. */
export type CropHour = {
  /** Degrees Celsius at the sea, and how many are lost for each metre above it. */
  atSea: number;
  perMetre: number;
  /** How hard it rained, 0 to 1. Snow counts for little until it melts. */
  rain: number;
};

/** Metres between the two heights the temperature is taken at. */
const CLIMB = 100;
/** Falls as snow below this, as everywhere else in the weather. */
const FREEZING = 0.5;
/** Water in falling snow that reaches the roots, against as much rain. */
const FROM_SNOW = 0.2;

const moment: WeatherMoment = { kind: "clear", hail: false };

/**
 * The weather of a whole hour, from the date and nothing else, or from the
 * kind the menu held. The same functions the sky runs on, so a crop has had
 * exactly the weather the player saw.
 */
export function cropHourAt(hour: number, held: WeatherKind | null, out: CropHour): CropHour {
  const { cover, precipitation } = KIND_LOOKS[held ?? kindAt(hour, moment).kind];
  out.atSea = weatherTemperature(hour, 0, cover, precipitation);
  const higher = weatherTemperature(hour, CLIMB, cover, precipitation);
  out.perMetre = (out.atSea - higher) / CLIMB;
  out.rain = precipitation * (out.atSea < FREEZING ? FROM_SNOW : 1);
  return out;
}
