import type { Ground } from "../../terrain/Ground";
import type { Terrain } from "../../terrain/Terrain";
import { SEA_LEVEL } from "../../terrain/terrainConstants";

/** Ice this thick holds a person: the usual rule for walking out on it. */
export const ICE_HOLDS_A_PERSON = 0.1;
/** A river this far above the sea is a river; below it, it has joined the sea, which never freezes. */
const ABOVE_THE_SEA = 0.05;
/** Metres over the still sea that its wash up a beach never reaches. */
const ABOVE_ANY_WASH = 0.5;

/** What the winter answers about a spot: how thick the ice, and how the snow slows a walk that way. */
export type WinterSource = {
  iceAt(height: number): number;
  paceAt(x: number, z: number, towardX: number, towardZ: number, feet: number): number;
};

/** The sea's waves: how high the water stands over still water at a spot, and how it moves there. */
export type WaveSource = {
  riseAt(x: number, z: number): number;
  motionAt(x: number, z: number, below: number, out: { x: number; y: number; z: number }): void;
};

/**
 * The ground as the winter leaves it, for anything that walks on it.
 *
 * A river frozen thick enough is ground at its own surface: no wading, no
 * deep-water stop, and it lies level. Deep snow slows walking, but not along
 * the way the player has already made through it. Everything else is the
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

  paceAt(x: number, z: number, towardX: number, towardZ: number, feet: number): number {
    return this.winter?.paceAt(x, z, towardX, towardZ, feet) ?? 1;
  }

  /** The height of ice that holds a person here, or −Infinity where the water runs open. */
  private iceSurfaceAt(x: number, z: number): number {
    if (!this.winter || this.terrain.waterDepthAt(x, z) <= 0) return -Infinity;
    const river = this.terrain.grid.riverSurfaceAt(x, z);
    if (!(river > SEA_LEVEL + ABOVE_THE_SEA)) return -Infinity;
    return this.winter.iceAt(river) >= ICE_HOLDS_A_PERSON ? river : -Infinity;
  }
}
