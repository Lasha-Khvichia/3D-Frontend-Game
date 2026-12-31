import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { publishStats } from "../../ui/bridge";
import { SEA_LEVEL } from "../terrain/terrainConstants";
import { KIND_LOOKS, type WeatherKind, type WeatherLook } from "./weatherKinds";
import { wandering } from "./weatherNoise";
import { blendLooks } from "./blendLooks";
import { HeldWeather, type HeldSpell } from "./HeldWeather";
import { kindAt, mistAt, type WeatherMoment } from "./sampleWeather";
import { weatherAloft } from "./weatherAloft";
import { weatherTemperature } from "./weatherTemperature";
import { windAt } from "./weatherWind";
import { SkyLead } from "./skyLead";
import {
  createWeatherState,
  formOf,
  weatherName,
  type WeatherListener,
  type WeatherState,
} from "./weatherState";

/** Metres over the ground up to which the player is standing in the weather, and not flying over it. */
const STANDING = 3;
/** Where the wind usually blows towards: east, off the westerlies. */
const PREVAILING_HEADING = Math.PI / 2;

/**
 * The weather: worked out afresh every step from the date and hour, never
 * stored, so the same moment always has the same weather — a forecast is the
 * same sum done for tomorrow. Each hour has a kind (`dayPlans.ts` decides
 * them), and the look eases across them (`blendLooks`).
 */
export class Weather {
  /** On the ground, or the sea, where the player is or under them: what everything there lives by. */
  readonly state: WeatherState = createWeatherState();
  /** Where the player's eyes are: the same until they fly (`weatherAloft`). */
  readonly aloft: WeatherState = createWeatherState();
  private readonly listeners: WeatherListener[] = [];
  private readonly watchers: WeatherListener[] = [];
  /** The kinds at four hour marks round now: the hour before, this, the next, the one after. */
  private readonly marks: WeatherMoment[] = [0, 1, 2, 3].map(() => ({
    kind: "clear",
    hail: false,
  }));
  private readonly looks: WeatherLook[] = [0, 1, 2, 3].map(() => KIND_LOOKS.clear);
  private readonly lead = new SkyLead();
  private readonly holds = new HeldWeather();
  private hours = 0;
  private shownName = "";

  /** `eye` is where the player is: the temperature, and so rain or snow, is taken there or on `ground` under it. */
  constructor(
    private readonly eye: Vector3,
    private readonly ground: { heightAt(x: number, z: number): number },
  ) {}

  /** Everything in the world that follows the weather gets every step's, as it is on the ground. */
  addListener(listener: WeatherListener): void {
    this.listeners.push(listener);
  }

  /** For what the player sees and hears round them: the weather at their own height. */
  addWatcher(watcher: WeatherListener): void {
    this.watchers.push(watcher);
  }

  /** For testing from the menu: hold one kind of weather, or null to let it run. */
  force(kind: WeatherKind | null): void {
    this.holds.hold(kind, this.hours);
  }

  /** The kind the menu is holding, if any: what soaked the ground has to follow it too. */
  get held(): WeatherKind | null {
    return this.holds.now;
  }

  /** The kind that was held during an hour, if any: the winter's snow is replayed with it. */
  readonly heldDuring = (hour: number): WeatherKind | null => this.holds.during(hour);

  /** Every weather held so far, for the save. */
  get heldSpells(): readonly HeldSpell[] {
    return this.holds.spells;
  }

  restoreHeld(spells: readonly HeldSpell[]): void {
    this.holds.restore(spells);
  }

  update(totalHours: number): void {
    const { state, holds } = this;
    if (totalHours < this.hours) holds.rewind(totalHours);
    this.hours = totalHours;
    const forced = holds.now;
    const hour = Math.floor(totalHours);
    for (let i = 0; i < 4; i += 1) {
      const mark = kindAt(hour - 1 + i, this.marks[i]!);
      if (forced) mark.kind = forced;
      this.looks[i] = KIND_LOOKS[mark.kind];
    }
    const t = totalHours - hour;
    blendLooks(this.looks, t, this.state);
    this.lead.apply(totalHours, forced, state);
    const now = this.marks[t < 0.5 ? 1 : 2]!;
    state.kind = now.kind;
    state.hail = now.hail && !forced;
    // Wind keeps its own spells whatever falls, swinging slowly either side of the westerly.
    state.wind = windAt(totalHours, state.wind);
    state.heading = PREVAILING_HEADING + 1.1 * wandering(totalHours / 40, 2);
    // Ground mist lies low (`HeightMistPlugin`), so it does not shorten the view over it.
    state.mist = forced ? 0 : mistAt(totalHours);
    const { x, y, z } = this.eye;
    const clearance = y - Math.max(this.ground.heightAt(x, z), SEA_LEVEL);
    const altitude = y - SEA_LEVEL;
    const low = altitude - Math.max(0, clearance - STANDING);
    state.temperature = weatherTemperature(totalHours, low, state.cover, state.precipitation);
    state.form = formOf(state);
    // Falling snow hides far more than rain does, and a blizzard nearly everything.
    if (state.form === "snow") {
      state.visibility = Math.min(state.visibility, 1400 - 1100 * state.precipitation);
      if (state.wind >= 10 && state.precipitation > 0.4) state.visibility = 120;
    }
    weatherAloft(state, { altitude, clearance }, totalHours, this.aloft);
    for (const listener of this.listeners) listener.setWeather(state);
    for (const watcher of this.watchers) watcher.setWeather(this.aloft);
    this.report();
  }

  /** Tells the overlay only when the name changes. How warm it is, `feelTheAir` tells it. */
  private report(): void {
    const name = weatherName(this.aloft);
    if (name === this.shownName) return;
    this.shownName = name;
    publishStats({ weather: name });
  }
}
