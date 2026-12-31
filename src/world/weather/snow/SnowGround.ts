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
import type { Snowpack } from "./deep/snowBearing";
import { SnowFooting } from "./deep/SnowFooting";
import { SnowTread, type BootListener } from "./deep/SnowTread";
import { StandingSnow } from "./deep/StandingSnow";
import { ThrownSnow } from "./deep/ThrownSnow";
import { snowDepthAt } from "./snowCover";
import { atSeaDepth, SEA_DEPTHS } from "./ice/iceHour";
import { depthAtHeight, SnowTrail, type HeldDuring, type Winter } from "./snowDepth";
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
/** Metres off at which nothing drawn round the player is left: the far ground's snow is then raised everywhere. */
const OUT_OF_SIGHT = 5000;

type HeapListener = (at: { readonly x: number; readonly y: number; readonly z: number }) => void;

/**
 * The winter on the ground: snow lying, ice on the rivers and the sea, and everything the
 * player has done to the snow.
 *
 * Snow and ice are functions of time like the weather (`snowDepth.ts`), so
 * nothing about them is stored. What is trodden, dug and piled is the one
 * thing that is (`PressedSnow`): no date can work that out.
 */
export class SnowGround implements WeatherListener {
  readonly pressed = new PressedSnow();
  readonly standing: StandingSnow;
  /** How it carries the player, by their weight. */
  readonly footing: SnowFooting;
  /** Snow on its way through the air, off a shovel. */
  readonly thrown: ThrownSnow;
  private readonly shovelled: ShovelledSnow;
  private readonly crumbs: SnowCrumbs;
  private readonly tread: SnowTread;
  private readonly map: PressMap;
  private readonly bed: SnowBed;
  private readonly trail = new SnowTrail();
  private winter: Winter | null = null;
  private readonly pack: Snowpack = { loose: 0, firm: 0, chill: 0 };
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
      packAt: (x: number, z: number, lies: number) => this.packAt(x, z, lies),
      restsAt: (x: number, z: number) => this.footing.restsAt(x, z),
    };
    this.footing = new SnowFooting(this.pressed, lying);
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

  /** Metres of snow where it lies deepest in all the land. */
  get deepest(): number {
    return Math.max(...snowField.deep, snowField.cap.depth) * MOST_HELD;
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

  /** Metres of ice on the sea, and degrees of its water, where it is this deep. */
  seaIceAt(depth: number): number {
    return atSeaDepth(snowField.seaIce, depth);
  }

  seaWaterAt(depth: number): number {
    return atSeaDepth(snowField.seaWater, depth);
  }

  /** Metres of snow this game hour brings where the player stands, below 0 for what it takes. */
  get growthUnderFoot(): number {
    return depthAtHeight(snowField.growth, this.bed.heightAt(this.eye.x, this.eye.z));
  }

  /** Whether there is any snow about for the player to stand in. */
  get isLying(): boolean {
    return this.underFoot > 0 || this.pressed.size > 0;
  }

  /** Whether the snow here is firm underfoot: trodden, or a crust that holds. */
  packedAt(x: number, z: number): boolean {
    return this.footing.isFirmAt(x, z);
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

  /**
   * Every step: snow and ice at every height, and what has become of the
   * trail. `close` says whether what lies near can be made out at this speed:
   * the shape of the snow round the player is only worked out if it can, and
   * if there is any.
   */
  update(totalHours: number, close: boolean): void {
    const winter = this.trail.at(totalHours, this.weather.heldDuring);
    this.winter = winter;
    for (let band = 0; band < winter.deep.length; band += 1) {
      snowField.deep[band] = winter.deep[band]!;
      snowField.ice[band] = winter.ice[band]!;
      snowField.growth[band] = winter.growth[band]!;
    }
    for (let at = 0; at < SEA_DEPTHS.length; at += 1) {
      snowField.seaIce[at] = winter.seaIce[at]!;
      snowField.seaWater[at] = winter.seaWater[at]!;
    }
    const { x, z } = this.eye;
    const floor = this.bed.heightAt(x, z);
    const lay = this.underFoot;
    this.underFoot = this.depthAt(x, z, floor);
    this.age(totalHours, lay - this.underFoot);
    snowField.filled = this.pressed.filled;
    snowField.settled = this.pressed.settled;
    snowField.middle.x = close ? x : x + OUT_OF_SIGHT;
    snowField.middle.z = z;
    this.map.update(x, z);
    const near = Math.max(this.depthAt(x, z, floor - HILL), this.depthAt(x, z, floor + HILL));
    const lying = close && (Math.max(near, this.underFoot) > 0.01 || this.pressed.size > 0);
    if (lying) this.bed.follow(x, z);
    this.standing.follow(x, z, lying);
  }

  /** Metres that lie on this spot if nobody has touched it. */
  private liesAt(x: number, z: number): number {
    const hold = this.bed.holdAt(x, z);
    return hold > 0 ? hold * this.depthAt(x, z, this.bed.heightAt(x, z)) : 0;
  }

  /** How much of the snow here is loose: a cap that outlasts the summer is firm all through. */
  private packAt(x: number, z: number, lies: number): Readonly<Snowpack> {
    const { pack, winter } = this;
    const height = this.bed.heightAt(x, z);
    const deep = this.depthAt(x, z, height);
    const loose = winter && deep > 0 ? Math.min(1, depthAtHeight(winter.loose, height) / deep) : 0;
    pack.loose = lies * loose;
    pack.firm = lies - pack.loose;
    pack.chill = winter ? depthAtHeight(winter.chill, height) : 0;
    return pack;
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
