import type { Ground } from "../../terrain/Ground";
import type { Terrain } from "../../terrain/Terrain";
import { SEA_LEVEL } from "../../terrain/terrainConstants";
import type { SnowFooting } from "./deep/SnowFooting";
import { ICE_HOLDS_A_PERSON } from "./ice/iceHour";
import { ABOVE_THE_SEA } from "./ice/iceShaders";

/** Metres over the still sea that its wash up a beach never reaches. */
const ABOVE_ANY_WASH = 0.5;

/**
 * What the winter answers about a spot: how thick the ice is on a river this
 * high and on the sea this deep, whether any snow lies about, and how it
 * carries whoever stands in it.
 */
export type WinterSource = {
  iceAt(height: number): number;
  seaIceAt(depth: number): number;
  readonly isLying: boolean;
  readonly footing: Pick<SnowFooting, "carriesAt" | "slowFall" | "paceAt" | "jumpAt">;
};

/** The sea at a spot: how deep it is, how high the water stands over still water, and how it moves. */
export type WaveSource = {
  depthAt(x: number, z: number): number;
  riseAt(x: number, z: number): number;
  motionAt(x: number, z: number, below: number, out: { x: number; y: number; z: number }): void;
};

/**
 * The ground as the winter leaves it, for anything that walks on it.
 *
 * A river or a sea frozen thick enough is ground at its own surface: no
 * wading, no swimming, and it lies level. Thawed thinner than that, it is
 * water again, and lets go of whoever stands on it. Snow carries the feet as
 * high over the ground as their owner's weight leaves them, slows walking, and
 * where it is deep and loose stops it, but not along the way already made
 * through it. Everything else is the
 * terrain's answer. Until the winter is wired in (`useWinter`), it is the
 * terrain exactly — the player is built before the snow, which follows them.
 *
 * The sea's surface here is the one its waves have (`useWaves`), so a swimmer
 * rides them and a wash up the beach wets the feet. The terrain's own answer
 * stays the still level, which roads, stones and maps are measured by.
 */
export class WinterGround implements Ground {
  private winter: WinterSource | null = null;
  private waves: WaveSource | null = null;

  constructor(private readonly terrain: Terrain) {}

  useWinter(winter: WinterSource): void {
    this.winter = winter;
  }

  useWaves(waves: WaveSource): void {
    this.waves = waves;
  }

  heightAt(x: number, z: number): number {
    return Math.max(this.terrain.heightAt(x, z), this.iceSurfaceAt(x, z));
  }

  slopeAt(x: number, z: number, out: { x: number; z: number }): void {
    if (this.iceSurfaceAt(x, z) > this.terrain.heightAt(x, z)) {
      out.x = 0;
      out.z = 0;
      return;
    }
    this.terrain.slopeAt(x, z, out);
  }

  waterSurfaceAt(x: number, z: number): number {
    const still = this.terrain.waterSurfaceAt(x, z);
    return still > SEA_LEVEL || !this.waves ? still : still + this.waves.riseAt(x, z);
  }

  waterDepthAt(x: number, z: number): number {
    const bed = this.terrain.heightAt(x, z);
    // High and dry, which is nearly always: no wave comes anywhere near it.
    if (bed > SEA_LEVEL + ABOVE_ANY_WASH && this.terrain.waterDepthAt(x, z) === 0) return 0;
    if (this.iceSurfaceAt(x, z) > -Infinity) return 0;
    return Math.max(0, this.waterSurfaceAt(x, z) - bed);
  }

  waterMotionAt(
    x: number,
    z: number,
    below: number,
    out: { x: number; y: number; z: number },
  ): void {
    if (this.waves && this.terrain.waterSurfaceAt(x, z) <= SEA_LEVEL) {
      this.waves.motionAt(x, z, below, out);
      return;
    }
    out.x = 0;
    out.y = 0;
    out.z = 0;
  }

  inlandAt(x: number, z: number): number {
    return this.terrain.inlandAt(x, z);
  }

  footingAt(x: number, z: number, feet: number): number {
    const floor = this.heightAt(x, z);
    return floor + (this.snowHere()?.carriesAt(x, z, feet - floor) ?? 0);
  }

  slowFall(x: number, z: number, feet: number, speed: number, seconds: number): number {
    const over = feet - this.heightAt(x, z);
    return this.snowHere()?.slowFall(x, z, over, speed, seconds) ?? speed;
  }

  paceAt(x: number, z: number, towardX: number, towardZ: number, feet: number): number {
    return this.snowHere()?.paceAt(x, z, towardX, towardZ, feet) ?? 1;
  }

  jumpAt(x: number, z: number, feet: number): number {
    return this.snowHere()?.jumpAt(x, z, feet) ?? 1;
  }

  private snowHere(): WinterSource["footing"] | null {
    return this.winter?.isLying ? this.winter.footing : null;
  }

  /** The height of ice that holds a person here, or −Infinity where the water runs open. */
  private iceSurfaceAt(x: number, z: number): number {
    if (!this.winter || this.terrain.waterDepthAt(x, z) <= 0) return -Infinity;
    const still = this.terrain.waterSurfaceAt(x, z);
    return this.iceOver(x, z, still) >= ICE_HOLDS_A_PERSON ? still : -Infinity;
  }

  /** Metres of ice on the water here, thick enough to stand on or not: 0 on dry land. */
  iceThicknessAt(x: number, z: number): number {
    if (this.terrain.waterDepthAt(x, z) <= 0) return 0;
    return this.iceOver(x, z, this.terrain.waterSurfaceAt(x, z));
  }

  private iceOver(x: number, z: number, still: number): number {
    if (!this.winter) return 0;
    if (still > SEA_LEVEL + ABOVE_THE_SEA) return this.winter.iceAt(still);
    return this.winter.seaIceAt(this.waves?.depthAt(x, z) ?? 0);
  }
}
