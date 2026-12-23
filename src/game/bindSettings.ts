import type { AutoResolution } from "../core/AutoResolution";
import { SettingsBinder } from "../settings/SettingsBinder";
import type { World } from "./buildWorld";
import { showWorldNow } from "./stepWorld";

/** Hands the settings binder every system the menu's settings reach. */
export function bindSettings(world: World, resolution: AutoResolution): SettingsBinder {
  return new SettingsBinder({
    resolution,
    camera: world.player.controller.camera,
    controller: world.player.controller,
    dayNight: world.dayNight,
    godRays: world.godRays,
    streaming: world.streaming,
    sky: world.sky,
    weather: world.weather,
    sound: world.sound,
    woodland: world.woodland,
    groundDetail: world.terrain.groundDetail,
    models: [world.barrels, world.cropPlants],
    followClock: () => showWorldNow(world),
  });
}
