import type { Scene } from "@babylonjs/core/scene";
import type { House } from "../world/houses/buildHouse";
import { isUnderWater } from "../world/UnderwaterFog";
import { attachPrecipitation } from "../world/weather/precipitation/attachPrecipitation";
import { SnowGround } from "../world/weather/snow/SnowGround";
import { Lightning } from "../world/weather/storm/Lightning";
import { ForecastReport } from "../world/weather/ForecastReport";
import { Weather } from "../world/weather/Weather";
import type { WeatherListener } from "../world/weather/weatherState";
import { WetGround } from "../world/weather/wet/WetGround";
import type { Land } from "./buildLand";

export type WorldWeather = ReturnType<typeof buildWeather>;

/**
 * The weather and everything it does. It is worked out from the date every
 * step and handed to its `followers` — the clouds, the trees, the grass, the
 * smoke — as it is on the ground, and to its `watchers` — the light, the fog —
 * as it is at the player's height. It brings down rain and snow, wet ground,
 * lying snow and ice, and lightning.
 */
export function buildWeather(
  scene: Scene,
  land: Land,
  houses: readonly House[],
  followers: readonly WeatherListener[],
  watchers: readonly WeatherListener[],
) {
  const { terrain, dayNight, godRays, sky, eye } = land;
  const weather = new Weather(eye, terrain);
  for (const listener of followers) weather.addListener(listener);
  for (const watcher of watchers) weather.addWatcher(watcher);

  // Rain, sleet, hail and snow falling, and kept out from under every roof.
  const falling = attachPrecipitation(scene, {
    ground: terrain,
    houses,
    dayNight,
    godRays,
    weather,
    underWater: (at) => isUnderWater(land.winterGround, at),
  });
  // And what the rain leaves behind: wet ground and puddles, dry under the roofs.
  const wet = new WetGround(eye, weather, dayNight, falling.roofs, land.terrainShade, terrain);
  weather.addListener(wet);
  // Snow that builds and melts, what is trodden and dug in it, and ice on the rivers.
  const snow = new SnowGround(scene, eye, terrain, weather, falling.shelter);
  // It stands no higher than the ground it lies on: nothing a sun shaft or a halo would miss.
  godRays.excludeFromOcclusion(snow.standing.mesh);
  dayNight.sunAndMoon.glow.exclude(snow.standing.mesh);
  weather.addListener(snow);
  land.winterGround.useWinter(snow);

  // Lightning in a storm, and thunder after it at the speed of sound.
  const lightning = new Lightning(scene, eye, weather, dayNight.light, () => {
    dayNight.refresh();
    sky.repaint();
  });
  for (const mesh of lightning.meshes) godRays.excludeFromOcclusion(mesh);

  // What tomorrow brings, from the same function of the date the day will run.
  const forecast = new ForecastReport(eye, terrain);

  return { weather, falling, wet, snow, lightning, forecast };
}
