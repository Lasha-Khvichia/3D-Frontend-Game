import { publishStats } from "../../ui/bridge";
import { WEATHER_KINDS, type WeatherKind } from "../../world/weather/weatherKinds";
import { defineSection } from "../saveSection";
import { isPlainObject } from "../shapeChecks";

type WeatherData = { readonly held: WeatherKind | "auto" };

/**
 * A weather the menu is holding, or "auto". Only that: the weather itself is a
 * function of the date and comes back with the clock.
 */
export const weatherSection = defineSection<WeatherData>({
  key: "weather",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is WeatherData =>
    isPlainObject(data) &&
    (data.held === "auto" || WEATHER_KINDS.some((kind) => kind === data.held)),
  collect: (world) => ({ held: world.weather.held ?? "auto" }),
  restore: (world, data) => {
    if (data.held === "auto") return;
    world.weather.force(data.held);
    publishStats({ weatherHeld: data.held });
  },
});
