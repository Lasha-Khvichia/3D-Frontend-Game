import { lerp, smoothStep } from "../blend";
import { CLOUD_BASE, CLOUD_TOP } from "../sky/cloudLayer";
import { formOf, type WeatherState } from "./weatherState";
import { weatherTemperature } from "./weatherTemperature";

/** Metres over the ground at which fog begins to thin, and at which it lies wholly below. */
const FOG_THINS = 120;
const FOG_TOP = 320;
/** Heights above the sea between which the rain is left behind: it falls out of the lower cloud. */
const RAIN_THINS = CLOUD_BASE + 100;
const RAIN_TOP = CLOUD_BASE + 800;
/** And between which the light and the sky's colour turn to those over the clouds. */
const LIGHT_FROM = CLOUD_BASE + 100;
const LIGHT_BY = CLOUD_BASE + (CLOUD_TOP - CLOUD_BASE) * 0.55;
/** Rain this heavy is all that shortens the view; under it, some of that is fog. */
const ALL_RAIN = 0.3;
/** Share of the ground's wind that blows over the clouds: the gusts belong to the storm under them. */
const WIND_OVER = 0.5;
/** Metres one sees where neither is. */
const CLEAR_VIEW = 3000;

/** Where the eye is in the air. */
export type AirHeight = {
  /** Metres above the sea. */
  readonly altitude: number;
  /** Metres above the ground or the water under it. */
  readonly clearance: number;
};

/**
 * The weather where the eye is, from the weather on the ground below it. Both
 * are the same until a broom goes up: then the fog stays in the valleys, the
 * rain and the snow stay under the clouds they fall from, and over the clouds
 * the sky is blue and the wind half as strong. The cover and the wind the clouds
 * are drawn with stay the ground's: a flier goes through the cloud, and does
 * not change it.
 */
export function weatherAloft(
  below: Readonly<WeatherState>,
  { altitude, clearance }: AirHeight,
  totalHours: number,
  out: WeatherState,
): void {
  Object.assign(out, below);
  const rainy = Math.min(1, below.precipitation / ALL_RAIN);
  const overFog = smoothStep(FOG_THINS, FOG_TOP, clearance);
  const overRain = smoothStep(RAIN_THINS, RAIN_TOP, altitude);
  const overClouds = smoothStep(LIGHT_FROM, LIGHT_BY, altitude);
  if (overFog === 0 && overClouds === 0 && clearance < 3) return;
  out.visibility = lerp(below.visibility, CLEAR_VIEW, lerp(overFog, overRain, rainy));
  out.precipitation = below.precipitation * (1 - overRain);
  out.cover = below.cover * (1 - overClouds);
  out.darkness = below.darkness * (1 - overClouds);
  out.wind = below.wind * lerp(1, WIND_OVER, overClouds);
  if (overClouds > 0.5) out.kind = "clear";
  out.temperature = weatherTemperature(totalHours, altitude, below.cover, out.precipitation);
  out.form = formOf(out);
}
