import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_HEIGHT } from "../../../player/createPlayerBean";
import type { Stride } from "../../../player/StrideTracker";
import type { Ground } from "../../terrain/Ground";
import type { WeatherListener, WeatherState } from "../weatherState";
import { PressedSnow } from "./deep/PressedSnow";
import { PressMap } from "./deep/PressMap";
import { ShovelledSnow } from "./deep/ShovelledSnow";
import { SnowBed, type Roofs } from "./deep/SnowBed";
import { SnowCrumbs } from "./deep/SnowCrumbs";
import { MOST_HELD } from "./deep/snowSizes";
import { paceThrough } from "./deep/snowPace";
import { SnowTread, type BootListener } from "./deep/SnowTread";
import { StandingSnow } from "./deep/StandingSnow";
import { ThrownSnow } from "./deep/ThrownSnow";
import { snowDepthAt } from "./snowCover";
import { depthAtHeight, SnowTrail, type HeldDuring } from "./snowDepth";
import { snowField } from "./snowField";

/** Metres an hour blown into every hole on a still day, for each metre a second of wind, and in the heaviest snowfall. */
const FILLS = 0.002;
const FILLS_IN_WIND = 0.0004;
const FILLS_IN_SNOWFALL = 0.016;
/** Metres an hour a pile settles in the cold, and with no snow left round it. */
const SETTLES = 0.003;
const MELTS = 0.02;
/** Metres up and down a hill the snow within sight may lie on. */
const HILL = 18;

type HeapListener = (at: { readonly x: number; readonly y: number; readonly z: number }) => void;

/**
 * The winter on the ground: snow lying, ice on the rivers, and everything the
 * player has done to the snow.
 *
 * Snow and ice are functions of time like the weather (`snowDepth.ts`), so
 * nothing about them is stored. What is trodden, dug and piled is the one
 * thing that is (`PressedSnow`): no date can work that out.
 */
export class SnowGround implements WeatherListener {
  readonly pressed = new PressedSnow();
  readonly standing: StandingSnow;
  /** Snow on its way through the air, off a shovel. */
  readonly thrown: ThrownSnow;
  private readonly shovelled: ShovelledSnow;
  private readonly crumbs: SnowCrumbs;
  private readonly tread: SnowTread;
  private readonly map: PressMap;
  private readonly bed: SnowBed;
  private readonly trail = new SnowTrail();
  /** Metres of snow that have fallen where the player stands: the grass is buried in it. */
  private underFoot = 0;
  private filling = FILLS;
  private heaped: HeapListener = () => {};
  private hours = Number.NaN;

  constructor(
    scene: Scene,
    private readonly eye: Vector3,
    private readonly ground: Ground,
    private readonly weather: { readonly heldDuring: HeldDuring },
    roofs: Roofs,
  ) {
    this.bed = new SnowBed(scene, ground, roofs);
    this.map = new PressMap(scene, this.pressed);
    this.standing = new StandingSnow(scene, this.bed);
    const lying = {
      liesAt: (x: number, z: number) => this.liesAt(x, z),
      bedAt: (x: number, z: number) => this.bed.heightAt(x, z),
    };
    this.crumbs = new SnowCrumbs(scene);
    this.tread = new SnowTread(this.pressed, lying, this.crumbs);
    this.shovelled = new ShovelledSnow(this.pressed, lying);
    const topAt = (x: number, z: number): number => this.heightAt(x, z);
    this.thrown = new ThrownSnow(scene, { topAt, land: (...at) => this.heap(...at) }, this.crumbs);
    snowField.press = this.map.texture;
  }

  setWeather(state: Readonly<WeatherState>): void {
    // Falling snow and wind fill a print in: a blizzard wipes a trail in hours.
    const falling = state.form === "snow" ? state.precipitation : 0;
    this.filling = FILLS + FILLS_IN_WIND * state.wind + FILLS_IN_SNOWFALL * falling;
  }

  get depthUnderFoot(): number {
    return this.underFoot;
  }

  /** Metres of loose snow the player is pushing through right now. */
  get pushed(): number {
    return this.tread.pushed;
  }

  /** Metres of snow that have fallen here, on open ground at this height. */
  depthAt(x: number, z: number, height: number): number {
    return snowDepthAt(snowField.deep, x, z, height);
  }

  /** Metres of snow standing here now, whatever has been trodden, dug or piled. */
  standsAt(x: number, z: number): number {
    return this.tread.standsAt(x, z);
  }

  /** How high the top of the snow is here, or the ground's where none lies. */
  heightAt(x: number, z: number): number {
    return this.shovelled.topAt(x, z);
  }

  /** A shovel pushed in here: takes what it can carry, in cubic metres. */
  dig(x: number, z: number, heading: number): number {
    const top = this.heightAt(x, z);
    const taken = this.shovelled.take(x, z, heading);
    if (taken > 0) this.crumbs.burst({ x, y: top, z }, 10, 0.16, 1.2, 0.5);
    return taken;
  }

  /** Lays loose snow down here. In open water it is gone. */
  heap(x: number, z: number, volume: number): void {
    if (this.ground.waterDepthAt(x, z) > 0) return;
    this.shovelled.heap(x, z, volume);
    if (volume > 0) this.heaped({ x, y: this.heightAt(x, z), z });
  }

  /** Tells `listener` whenever loose snow comes down, and where. */
  onHeaped(listener: HeapListener): void {
    this.heaped = listener;
  }

  /** Tells `listener` of every boot the player puts down, and the snow it came down in. */
  onBoot(listener: BootListener): void {
    this.tread.onBoot = listener;
  }

  /** Metres of ice on water at this height. */
  iceAt(height: number): number {
    return depthAtHeight(snowField.ice, height);
  }

  /** Whether the snow here has been trodden firm. */
  packedAt(x: number, z: number): boolean {
    const lies = this.liesAt(x, z);
    return lies > 0 && this.pressed.at(x, z).gone > lies * 0.5;
  }

  /** Share of normal speed a body with its feet this high is left, going this way. */
  paceAt(x: number, z: number, towardX: number, towardZ: number, feet: number): number {
    if (this.underFoot <= 0 && this.pressed.size === 0) return 1;
    return paceThrough(this.tread, this.bed, x, z, towardX, towardZ, feet);
  }

  /** One of the player's strides, as it is heard: the print it leaves. */
  stride(stride: Stride, heading: number): void {
    this.tread.tread(stride, this.eye.x, this.eye.z, heading);
  }

  /** Every step, after the player has moved: the way they have made through the snow. */
  follow(seconds: number): void {
    const { x, y, z } = this.eye;
    this.tread.advance(seconds, x, z, y - PLAYER_HEIGHT / 2);
    this.thrown.update(seconds);
  }

  /** Every step: snow and ice at every height, and what has become of the trail. */
  update(totalHours: number): void {
    const winter = this.trail.at(totalHours, this.weather.heldDuring);
    for (let band = 0; band < winter.deep.length; band += 1) {
      snowField.deep[band] = winter.deep[band]!;
      snowField.ice[band] = winter.ice[band]!;
    }
    const { x, z } = this.eye;
    this.bed.follow(x, z);
    const floor = this.bed.heightAt(x, z);
    const lay = this.underFoot;
    this.underFoot = this.depthAt(x, z, floor);
    this.age(totalHours, lay - this.underFoot);
    snowField.filled = this.pressed.filled;
    snowField.settled = this.pressed.settled;
    snowField.middle.x = x;
    snowField.middle.z = z;
    this.map.update(x, z);
    const near = Math.max(this.depthAt(x, z, floor - HILL), this.depthAt(x, z, floor + HILL));
    this.standing.follow(x, z, Math.max(near, this.underFoot) > 0.01 || this.pressed.size > 0);
  }

  /** Metres that lie on this spot if nobody has touched it. */
  private liesAt(x: number, z: number): number {
    const hold = this.bed.holdAt(x, z);
    return hold > 0 ? hold * this.depthAt(x, z, this.bed.heightAt(x, z)) : 0;
  }

  /** Lets the wind and the thaw work on the trail for the time that has passed. */
  private age(totalHours: number, melted: number): void {
    const passed = totalHours - this.hours;
    this.hours = totalHours;
    // The clock was put back: none of it has happened yet.
    if (passed < 0) this.pressed.clear();
    if (!(passed > 0)) return;
    const thaw = this.underFoot > 0 ? Math.max(0, melted) : MELTS * passed;
    const deepest = (x: number, z: number): number =>
      MOST_HELD * this.depthAt(x, z, this.bed.heightAt(x, z));
    this.pressed.pass(this.filling * passed, SETTLES * passed + thaw, deepest, this.eye);
  }
}
