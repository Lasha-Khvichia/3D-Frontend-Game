import { HOURS_PER_DAY } from "../../calendar/calendar";
import { halfDayHours, SOLAR_NOON_HOUR } from "../../celestialPath";
import type { WeatherState } from "../../weather/weatherState";
import type { Hour } from "./dayRules";

/** The hour as a villager sees it: the clock, the sun's hours that day, and the sky. */
export function hourNow(
  totalHours: number,
  weather: Readonly<WeatherState>,
  snow: number,
  bedtime: number,
): Hour {
  const day = Math.floor(totalHours / HOURS_PER_DAY);
  const half = halfDayHours(day * HOURS_PER_DAY + SOLAR_NOON_HOUR);
  return {
    hour: totalHours - day * HOURS_PER_DAY,
    sunrise: SOLAR_NOON_HOUR - half,
    sunset: SOLAR_NOON_HOUR + half,
    falling: weather.precipitation,
    thunder: weather.kind === "thunderstorm" && weather.darkness > 0.6,
    ...{ wind: weather.wind, temperature: weather.temperature, snow, bedtime },
  };
}
