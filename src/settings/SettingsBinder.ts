import type { AutoResolution } from "../core/AutoResolution";
import type { PlayerController } from "../player/PlayerController";
import type { DayNightCycle } from "../world/DayNightCycle";
import type { SunGodRays } from "../world/SunGodRays";
import type { WorldStreaming } from "../world/WorldStreaming";
import type { Sky } from "../world/sky/Sky";
import type { SoundScape } from "../audio/SoundScape";
import type { Weather } from "../world/weather/Weather";
import type { GroundDetail } from "../world/terrain/groundDetail/GroundDetail";
import { SHADOW_RANGE } from "../world/forest/treeTiers";
import { FAR_SHADOW_REACH } from "../world/shadows/farSunShadows";
import { MAX_PIXEL_RATIO } from "../core/createEngine";
import { publishStats, subscribeToCommands } from "../ui/bridge";
import { readSettings, subscribeToSettings } from "./settingsStore";
import type { GameSettings, ModelQuality } from "./gameSettings";

export type SettingsTargets = {
  /** How frames are drawn: reusing commands, and at an even pace. */
  readonly drawing: { setFast(on: boolean): void; setSteady(on: boolean): void };
  readonly resolution: AutoResolution;
  readonly controller: PlayerController;
  readonly dayNight: DayNightCycle;
  readonly godRays: SunGodRays;
  readonly streaming: WorldStreaming;
  readonly sky: Sky;
  readonly weather: Weather;
  readonly sound: SoundScape;
  /** Every tree: how far off they cast. */
  readonly trees: { setShadowRange(metres: number): void };
  readonly groundDetail: GroundDetail;
  readonly grass: { setThinner(on: boolean): void };
  readonly miniMap: { setSlower(on: boolean): void; setFlat(flat: boolean): void };
  /** Everything made in Blender, the trees among it, each drawn in as much detail as asked. */
  readonly models: readonly { setQuality(quality: ModelQuality): void }[];
  /** Brings everything the clock decides up to date at once: no step runs while paused. */
  readonly followClock: () => void;
};

/**
 * Pushes the settings store into the running game, and handles the live
 * controls the menu sends that are not settings, such as jumping the clock or
 * the date.
 *
 * Everything here is one-way: the menu writes, the game reads. Nothing in the
 * game writes back into settings.
 */
export class SettingsBinder {
  private readonly unsubscribeSettings: () => void;
  private readonly unsubscribeCommands: () => void;

  constructor(private readonly targets: SettingsTargets) {
    this.unsubscribeSettings = subscribeToSettings(() => this.apply(readSettings()));
    this.unsubscribeCommands = subscribeToCommands((command) => {
      // In a friend's world the clock and the weather are theirs.
      if (targets.dayNight.isLed) return;
      if (command.type === "set-time-of-day") targets.dayNight.setTimeOfDay(command.hour);
      else if (command.type === "set-date") targets.dayNight.setDayOfYear(command.dayOfYear);
      else if (command.type === "set-weather") {
        targets.weather.force(command.kind === "auto" ? null : command.kind);
        publishStats({ weatherHeld: command.kind });
      } else return;
      // The menu is open, so the game is paused: the weather, the sky and the
      // lamps must follow now, not on resume.
      targets.followClock();
    });
    this.apply(readSettings());
  }

  dispose(): void {
    this.unsubscribeSettings();
    this.unsubscribeCommands();
  }

  private apply(settings: GameSettings): void {
    const { resolution, controller, dayNight, godRays, streaming, sky } = this.targets;

    // Babylon's fov is vertical and in radians.
    controller.setFieldOfView((settings.fieldOfView * Math.PI) / 180);
    controller.setLookSensitivity(settings.mouseSensitivity);
    controller.setInvertLook(settings.invertLook);
    controller.setHeadBobStrength(settings.headBobStrength);
    controller.setMoveSpeedScale(settings.travelSpeed);
    streaming.setRenderDistance(settings.renderDistance);
    this.targets.sound.setVolumes(settings.soundVolume, {
      weather: settings.weatherVolume,
      footsteps: settings.footstepVolume,
      water: settings.waterVolume,
      animals: settings.animalVolume,
      houses: settings.houseVolume,
      tools: settings.toolVolume,
    });

    // Hardware scaling is the inverse of resolution, and it sits on top of the
    // device pixel ratio cap rather than replacing it.
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO) * settings.renderScale;
    resolution.configure(ratio, settings.autoResolution);

    godRays.setEnabled(settings.sunEffects);
    dayNight.sunAndMoon.setGlareVisible(settings.sunEffects);
    dayNight.sunAndMoon.setShadowQuality(settings.shadowQuality);
    const far = settings.shadowQuality === "far";
    this.targets.trees.setShadowRange(far ? FAR_SHADOW_REACH : SHADOW_RANGE);
    sky.setQuality(settings.clouds);
    this.targets.groundDetail.setQuality(settings.groundDetail);
    for (const model of this.targets.models) model.setQuality(settings.modelDetail);
    dayNight.setClockFrozen(settings.clockFrozen);
    this.applyFpsSavers(settings);
  }

  /** The menu's Performance section. */
  private applyFpsSavers(settings: GameSettings): void {
    const { drawing, dayNight, streaming, grass, miniMap } = this.targets;
    drawing.setFast(settings.fastDrawing);
    drawing.setSteady(settings.steadyPace);
    dayNight.sunAndMoon.skipUnseenShadows(settings.skipUnseenShadows);
    streaming.setSimplerHouses(settings.simplerHouses);
    grass.setThinner(settings.thinnerGrass);
    miniMap.setSlower(settings.slowerMiniMap);
    miniMap.setFlat(settings.miniMapStyle === "2d");
  }
}
