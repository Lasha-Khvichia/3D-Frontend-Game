import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { WeatherKind } from "../weather/weatherKinds";
import type { WeatherState } from "../weather/weatherState";
import type { SeaBedMap } from "./SeaBedMap";
import { seaHeightAt } from "./seaState";
import { swashAt, waveShareAt, washSize } from "./shoreRules";
import { waterField } from "./waterField";
import { createWaves, shareSea, type SeaWave } from "./waveSpectrum";

/** The open sea's rise over still water, as a share of its trough-to-crest height. */
const RISE_SHARE = 0.6;
/** Seconds between one wash up the beach and the next. */
const WASH_SECONDS = 6.5;
/** Wind that roughens water as much as it ever will, and that starts the first whitecaps. */
const ROUGHEST_WIND = 14;
const WHITECAPS_FROM = 0.6;
const WHITECAPS_FULL = 4;
/** How fast the wind carries the small roughness over the water, as a share of its own speed. */
const DRIFT_SHARE = 0.012;
/** The broader of its two layers moves slower, and across the other: they never line up. */
const WIDE_DRIFT = 0.6;
const TURN = Math.PI * 2;

type Weather = { readonly state: Readonly<WeatherState>; readonly held: WeatherKind | null };
type Place = { readonly x: number; readonly z: number };
export type WaterMotion = { x: number; y: number; z: number };

/**
 * The sea's waves: their size from the wind (`seaHeightAt`), and every
 * question about them — how high the water stands at a point, and how it
 * moves there.
 *
 * Each is a Gerstner wave: the water goes round in circles as the wave
 * passes, so crests are sharp, troughs broad, and whatever floats is carried
 * forward on a crest and back in a trough. The shader (`waterGlsl.ts`) draws
 * this same sum; the two must stay alike or the swimmer floats off the water.
 *
 * Steps move them, so they stand still while paused. `present` gives the
 * shaders the moment between two steps that the eye is drawn at.
 */
export class SeaWaves {
  private readonly waves: SeaWave[] = createWaves();
  /** Where each wave is in its cycle at the anchor, and which way it runs. */
  private readonly phases = this.waves.map((_, i) => i * 1.7);
  private readonly runs = this.waves.map(() => ({ x: 0, z: 1 }));
  /** Metres from trough to crest, now. */
  height = 0;
  private lean = 0;
  private lastStep = 0;
  private readonly rest = { x: 0, z: 0 };
  /** How far each layer of the small roughness has been carried, in tiles, and its speed. */
  private readonly drifted = [0, 0, 0, 0];
  private readonly drifting = [0, 0, 0, 0];

  constructor(
    private readonly surface: Mesh,
    private readonly bed: SeaBedMap,
  ) {}

  /** Settles once the sea bed is known: until then every wave is flat. */
  get ready(): Promise<void> {
    return this.bed.ready;
  }

  /** Every step, before the player moves. With no seconds it only takes the weather's new size. */
  update(seconds: number, totalHours: number, weather: Weather, eye: Place): void {
    const { state, held } = weather;
    const height = seaHeightAt(totalHours, held);
    this.height = height;
    this.lean = shareSea(this.waves, height);
    this.lastStep = seconds;
    this.bed.follow(eye.x, eye.z);
    const field = waterField;
    const overX = eye.x - field.anchorX;
    const overZ = eye.z - field.anchorZ;
    for (let i = 0; i < this.waves.length; i += 1) {
      const { perMetre, perSecond, turn } = this.waves[i]!;
      const run = this.runs[i]!;
      run.x = Math.sin(state.heading + turn);
      run.z = Math.cos(state.heading + turn);
      const moved = perMetre * (run.x * overX + run.z * overZ) - perSecond * seconds;
      this.phases[i] = (this.phases[i]! + moved) % TURN;
    }
    field.anchorX = eye.x;
    field.anchorZ = eye.z;
    field.rise = height * RISE_SHARE;
    field.swash = washSize(height);
    field.swashPhase = (field.swashPhase + (TURN / WASH_SECONDS) * seconds) % TURN;
    const caps = (height - WHITECAPS_FROM) / (WHITECAPS_FULL - WHITECAPS_FROM);
    field.whitecaps = Math.min(1, Math.max(0, caps));
    field.roughness = 0.12 + 0.5 * Math.min(1, state.wind / ROUGHEST_WIND);
    const windX = Math.sin(state.heading) * state.wind * DRIFT_SHARE;
    const windZ = Math.cos(state.heading) * state.wind * DRIFT_SHARE;
    [windX, windZ, windZ * WIDE_DRIFT, windX * WIDE_DRIFT].forEach((speed, i) => {
      this.drifting[i] = speed;
      this.drifted[i] = (this.drifted[i]! + speed * seconds) % 1;
    });
  }

  /** Every drawn frame: `progress` of the way from the last step to this one, under the eye given. */
  present(progress: number, eye: Place): void {
    const behind = this.lastStep * (1 - progress);
    const { waves, leans, drift } = waterField;
    for (let i = 0; i < this.waves.length; i += 1) {
      const { perMetre, perSecond, height, length } = this.waves[i]!;
      const run = this.runs[i]!;
      const at = i * 4;
      waves[at] = run.x * perMetre;
      waves[at + 1] = run.z * perMetre;
      waves[at + 2] = this.phases[i]! + perSecond * behind;
      waves[at + 3] = height;
      const lean = height * this.lean;
      leans[at] = run.x * lean;
      leans[at + 1] = run.z * lean;
      leans[at + 2] = lean * perMetre;
      leans[at + 3] = length;
    }
    for (let i = 0; i < 4; i += 1) drift[i] = this.drifted[i]! - this.drifting[i]! * behind;
    this.surface.position.x = eye.x;
    this.surface.position.z = eye.z;
  }

  /** Metres of still water over the bed here, below 0 on land. */
  depthAt(x: number, z: number): number {
    return -this.bed.heightAt(x, z);
  }

  /** Metres the water stands over the still sea's level here, now. */
  riseAt(x: number, z: number): number {
    const share = this.findRest(x, z);
    const { anchorX, anchorZ } = waterField;
    let rise = swashAt(x, z, this.depthAt(x, z));
    for (let i = 0; i < this.waves.length; i += 1) {
      const { height } = this.waves[i]!;
      rise += share * height * Math.cos(this.cycle(i, anchorX, anchorZ));
    }
    return rise;
  }

  /** How the water moves here, metres a second, `below` metres under the surface: less the deeper. */
  motionAt(x: number, z: number, below: number, out: WaterMotion): void {
    const share = this.findRest(x, z);
    const { anchorX, anchorZ } = waterField;
    out.x = 0;
    out.y = 0;
    out.z = 0;
    for (let i = 0; i < this.waves.length; i += 1) {
      const { height, perMetre, perSecond } = this.waves[i]!;
      const cycle = this.cycle(i, anchorX, anchorZ);
      const speed = share * height * perSecond * Math.exp(-perMetre * Math.max(0, below));
      const along = speed * this.lean * Math.cos(cycle);
      out.x += this.runs[i]!.x * along;
      out.z += this.runs[i]!.z * along;
      out.y += speed * Math.sin(cycle);
    }
  }

  private cycle(i: number, anchorX: number, anchorZ: number): number {
    const run = this.runs[i]!;
    const { perMetre } = this.waves[i]!;
    const { x, z } = this.rest;
    return perMetre * (run.x * (x - anchorX) + run.z * (z - anchorZ)) + this.phases[i]!;
  }

  /**
   * The still-water place whose water is now at (x, z), left in `rest`, and
   * how much of their open height the waves have there. A Gerstner wave moves
   * the water sideways, so the place is found by stepping back three times.
   */
  private findRest(x: number, z: number): number {
    const { rest } = this;
    const { anchorX, anchorZ } = waterField;
    rest.x = x;
    rest.z = z;
    let share = 0;
    for (let round = 0; round < 3; round += 1) {
      share = waveShareAt(this.depthAt(rest.x, rest.z));
      let leanX = 0;
      let leanZ = 0;
      for (let i = 0; i < this.waves.length; i += 1) {
        const lean = share * this.waves[i]!.height * this.lean;
        const sine = Math.sin(this.cycle(i, anchorX, anchorZ));
        leanX += this.runs[i]!.x * lean * sine;
        leanZ += this.runs[i]!.z * lean * sine;
      }
      rest.x = x + leanX;
      rest.z = z + leanZ;
    }
    return share;
  }
}
