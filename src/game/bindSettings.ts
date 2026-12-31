import type { GameRuntime } from "../core/GameRuntime";
import { SettingsBinder } from "../settings/SettingsBinder";
import type { World } from "./buildWorld";
import { showWorldNow } from "./stepWorld";

/** Hands the settings binder every system the menu's settings reach. */
export function bindSettings(world: World, runtime: GameRuntime): SettingsBinder {
  return new SettingsBinder({
    resolution: runtime.resolution,
    drawing: runtime,
    controller: world.player.controller,
    dayNight: world.dayNight,
    godRays: world.godRays,
    streaming: world.streaming,
    sky: world.sky,
    weather: world.weather,
    sound: world.sound,
    trees: world.forest,
    groundDetail: world.terrain.groundDetail,
    grass: world.grass,
    miniMap: world.miniMap,
    models: [world.barrels, world.cropPlants, world.villagers, world.forest],
    followClock: () => showWorldNow(world),
  });
}
