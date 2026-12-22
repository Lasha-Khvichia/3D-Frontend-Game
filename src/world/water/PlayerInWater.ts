import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Ground } from "../terrain/Ground";
import type { RipplePool } from "./RipplePool";
import type { SplashDrops } from "./SplashDrops";

/** What moves through the water: what `PlayerController` already shows. */
export type Wader = {
  readonly bean: AbstractMesh;
  readonly height: number;
  readonly isSwimming: boolean;
};
/** A splash the ears should have too: a fall into water, or an arm coming down in it. */
export type WaterSound = { readonly kind: "splash" | "stroke"; readonly strength: number };

/** Metres round the body that its water is pushed over, and how far a whole body lowers it. */
const BODY_RADIUS = 0.55;
const BODY_PUSH = 0.16;
/** Metres under the surface where a diver no longer moves it. */
const TOO_DEEP = 0.8;
/** Metres a second downwards that makes a fall a splash, and the fall that splashes most. */
const SPLASH_FROM = 2.2;
const SPLASH_MOST = 11;
/** Metres waded between one kicked-up splash and the next, and seconds between a swimmer's strokes. */
const KICK_METRES = 0.65;
const STROKE_SECONDS = 0.8;
/** The water a splash throws up falls back and bobs: how many rings that sends out, and how fast. */
const RINGS = 4;
const RINGS_A_SECOND = 3.2;
const RING_PUSH = 0.05;
/** Metres in one step past which the player was put somewhere, not moved there. */
const A_LEAP = 3;
/** Raindrops a step on the water near the player in the heaviest rain, and how far round. */
const RAIN_DROPS = 5;
const RAIN_REACH = 9;

/**
 * What the player's body does to the water it is in. As it moves, the water
 * it leaves rises back and the water it enters is pushed aside; the pool
 * turns that into a bow wave, a wake and rings (`RipplePool`). Falls, wading
 * feet and swimming arms throw up drops and foam.
 */
export class PlayerInWater {
  private readonly was = { x: 0, y: 0, z: 0, share: 0 };
  private waded = 0;
  private sinceStroke = 0;
  private rightSide = false;
  /** The last splash: where, how hard, and the seconds since. */
  private readonly bobbing = { x: 0, z: 0, strength: 0, since: 0 };
  private readonly at = new Vector3();
  private heard: (sound: WaterSound) => void = () => {};

  constructor(
    private readonly wader: Wader,
    private readonly ground: Ground,
    private readonly pool: RipplePool,
    private readonly drops: SplashDrops,
  ) {}

  /** Hears every splash and stroke, for the sound of them. */
  onSound(heard: (sound: WaterSound) => void): void {
    this.heard = heard;
  }

  /** Every step, after the player has moved. `rain` is how hard it falls, 0 to 1. */
  update(seconds: number, rain: number): void {
    const { was, pool } = this;
    const { x, y, z } = this.wader.bean.position;
    pool.update(seconds, x, z);
    this.bob(seconds);
    const moved = Math.hypot(x - was.x, z - was.z);
    const fell = (was.y - y) / seconds;
    if (moved > A_LEAP) was.share = 0;
    const surface = this.ground.waterSurfaceAt(x, z);
    const feet = y - this.wader.height / 2;
    const under = this.ground.waterDepthAt(x, z) > 0 ? surface - feet : 0;
    const share = shareInWater(under, this.wader.height);
    this.at.set(x, surface, z);
    if (was.share > 0) pool.stir(was.x, was.z, BODY_RADIUS, BODY_PUSH * was.share, 0);
    if (share > 0) {
      const speed = moved > A_LEAP ? 0 : moved / seconds;
      const foam = Math.min(0.65, Math.max(0, speed - 0.6) * 0.2) * share;
      pool.stir(x, z, BODY_RADIUS, -BODY_PUSH * share, foam);
      if (was.share === 0 && fell > SPLASH_FROM && moved <= A_LEAP) this.splash(fell);
      this.kick(moved, speed, under);
      this.stroke(seconds, speed, under);
      this.rainOn(rain, x, z);
    }
    was.x = x;
    was.y = y;
    was.z = z;
    was.share = share;
  }

  private splash(fell: number): void {
    const strength = Math.min(1, fell / SPLASH_MOST);
    const { x, z } = this.at;
    this.pool.stir(x, z, 0.5 + 0.5 * strength, -0.3 * strength, 1);
    Object.assign(this.bobbing, { x, z, strength, since: 0 });
    this.drops.burst(this.at, 40 + 150 * strength, 0.4, 2 + 3.6 * strength, 1 + 1.6 * strength);
    this.heard({ kind: "splash", strength });
  }

  /** The place of the last splash bobbing up and down: one ring each time, each weaker. */
  private bob(seconds: number): void {
    const { x, z, strength, since } = this.bobbing;
    if (strength === 0) return;
    this.bobbing.since += seconds;
    const turns = since * RINGS_A_SECOND;
    if (turns > RINGS) this.bobbing.strength = 0;
    const push = Math.sin(turns * Math.PI * 2) * RING_PUSH * strength * (1 - turns / RINGS);
    this.pool.stir(x, z, 0.38, push, 0);
  }

  /** A wading foot coming down: small drops, more at a run, none once the water is past the hips. */
  private kick(moved: number, speed: number, under: number): void {
    if (this.wader.isSwimming || under > 1) return;
    this.waded += moved;
    if (this.waded < KICK_METRES) return;
    this.waded = 0;
    const beside = this.besideBody(moved, 0.18);
    this.pool.stir(beside.x, beside.z, 0.3, -0.05, Math.min(0.9, 0.25 + speed * 0.09));
    this.drops.burst(beside, 4 + speed * 3, 0.12, 0.9 + speed * 0.28, 0.5 + speed * 0.12);
  }

  /** An arm coming down, on one side and then the other, while swimming along the surface. */
  private stroke(seconds: number, speed: number, under: number): void {
    this.sinceStroke += seconds;
    if (!this.wader.isSwimming || speed < 0.8 || under > this.wader.height) return;
    if (this.sinceStroke < STROKE_SECONDS) return;
    this.sinceStroke = 0;
    const beside = this.besideBody(speed, 0.5);
    this.pool.stir(beside.x, beside.z, 0.35, -0.1, 0.8);
    this.drops.burst(beside, 14, 0.15, 1.5, 0.7);
    this.heard({ kind: "stroke", strength: Math.min(1, speed / 4) });
  }

  /** A place on the surface `out` metres to one side of the way the body moves, then the other. */
  private besideBody(moved: number, out: number): Vector3 {
    this.rightSide = !this.rightSide;
    const { x, z } = this.wader.bean.position;
    const side = moved > 0 ? (this.rightSide ? out : -out) : 0;
    const length = Math.hypot(x - this.was.x, z - this.was.z) || 1;
    this.at.x = x + ((z - this.was.z) / length) * side;
    this.at.z = z - ((x - this.was.x) / length) * side;
    return this.at;
  }

  private rainOn(rain: number, x: number, z: number): void {
    for (let drop = rain * RAIN_DROPS; drop > Math.random(); drop -= 1) {
      const away = (): number => (Math.random() * 2 - 1) * RAIN_REACH;
      this.pool.stir(x + away(), z + away(), 0.24, -0.02, 0);
    }
  }
}

/** How much of a body moves the surface: more the deeper it stands in it, none far under it. */
function shareInWater(under: number, height: number): number {
  if (under <= 0) return 0;
  const over = Math.min(1, Math.max(0, (under - height) / TOO_DEEP));
  return Math.min(1, Math.sqrt(under)) * (1 - over);
}
