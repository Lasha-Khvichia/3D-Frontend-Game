import { standsOn } from "./bootPrint";
import type { PressedSnow } from "./PressedSnow";
import { sinksInto, type Snowpack } from "./snowBearing";
import { paceIn, FELT_AT } from "./snowPace";

/** Metres a second a body sinks at under its own weight, and at which it treads its way up onto firmer snow. */
const SINKS_AT = 1.2;
const PER_STEP = SINKS_AT / 60;
/** Metres a wall of snow can carry the feet higher in one go: kicked into steps, and trodden down. */
const TREADS_UP = 0.9;
/** Metres under where the snow carries them from which the feet are put there at once: the clock was moved. */
const BURIED = 1.4;
/** How much of a fall's speed each metre of loose snow takes: half of it is left after 1.4 m. */
const BRAKES = 0.5;
/** Share of a heap that is left under a boot: thrown snow is lumps, and has packed a little. */
const HEAP_HOLDS = 0.35;
/** Metres off the body's middle at which the snow has hold of its legs. */
const ROUND_LEGS = 0.4;
/** Metres round about that carry a boot as if they were trodden: hardly a print. */
const FIRM = 0.06;

/** A wall of snow too high to tread up, or snow too deep for the strength that is left. */
export type SnowStop = "wall" | "weak" | null;

/** The snow under and round a spot, as `SnowGround` knows it. */
export type SnowUnder = {
  /** Metres that lie on untouched ground here. */
  liesAt(x: number, z: number): number;
  bedAt(x: number, z: number): number;
  /** What those metres are made of. The same object every time. */
  packAt(x: number, z: number, lies: number): Readonly<Snowpack>;
};

/**
 * How the snow carries the player, by what they weigh: how high their feet
 * stand in it, how it slows them, and whether it lets them go on at all.
 *
 * `over` is always how high the feet are over the ground under the snow.
 */
export class SnowFooting {
  private kilos = 75;
  private strength = 1;
  private stop: SnowStop = null;

  constructor(
    private readonly snow: PressedSnow,
    private readonly under: SnowUnder,
  ) {}

  /** Before the player moves: what they weigh with all they carry, and the share of their strength that is left. */
  bear(kilos: number, strength: number): void {
    this.kilos = kilos;
    this.strength = strength;
    this.stop = null;
  }

  /** What kept the player from going on in this step, if they tried. */
  get stoppedBy(): SnowStop {
    return this.stop;
  }

  /** Metres of snow standing here now. */
  standsAt(x: number, z: number): number {
    return standsOn(this.snow.at(x, z), this.under.liesAt(x, z));
  }

  /** Metres the player would sink into what lies here untouched. */
  sinksAt(x: number, z: number): number {
    const lies = this.under.liesAt(x, z);
    return lies > 0 ? sinksInto(this.under.packAt(x, z, lies), this.kilos) : 0;
  }

  /** Metres of snow left under the player's feet, once they have sunk as far as they do. */
  restsAt(x: number, z: number): number {
    const lies = this.under.liesAt(x, z);
    const { gone, piled } = this.snow.at(x, z);
    const heap = HEAP_HOLDS * piled;
    if (lies <= 0) return heap;
    // What has been trodden here once is packed, and carries: it is not sunk into again.
    return Math.min(Math.max(0, lies - gone), lies - this.sinksAt(x, z)) + heap;
  }

  /** How high over the ground the feet are borne in this step: sinking in, or treading up. */
  carriesAt(x: number, z: number, over: number): number {
    const rests = this.restsAt(x, z);
    if (over < rests - BURIED) return rests;
    if (over < rests) return Math.min(rests, over + PER_STEP);
    return Math.max(rests, Math.min(this.standsAt(x, z), over - PER_STEP));
  }

  /** What is left of a fall's speed, metres a second, after the snow it goes through in this step. */
  slowFall(x: number, z: number, over: number, speed: number, seconds: number): number {
    const from = Math.min(over, this.standsAt(x, z));
    const through = from - Math.max(over - speed * seconds, this.restsAt(x, z));
    if (through <= 0 || speed <= SINKS_AT) return speed;
    return Math.max(SINKS_AT, speed * Math.exp(-BRAKES * through));
  }

  /**
   * Share of normal speed left going this way. The legs go through what stands
   * over the place that will carry them, and they can tread their way up to
   * that; only a wall higher than they can tread has to be gone through itself.
   */
  paceAt(x: number, z: number, towardX: number, towardZ: number, feet: number): number {
    let deepest = 0;
    let wall = false;
    for (const away of FELT_AT) {
      const [aheadX, aheadZ] = [x + towardX * away, z + towardZ * away];
      const carried = this.under.bedAt(aheadX, aheadZ) + this.restsAt(aheadX, aheadZ);
      const trodden = Math.max(feet, Math.min(carried, feet + TREADS_UP));
      const loose = this.looseOver(aheadX, aheadZ, trodden);
      if (loose <= deepest) continue;
      deepest = loose;
      wall = carried > trodden;
    }
    const pace = paceIn(deepest / this.strength);
    if (pace === 0) this.stop = wall ? "wall" : "weak";
    return pace;
  }

  /** Metres of the legs that stand in snow. */
  gripsAt(x: number, z: number, feet: number): number {
    const sides = [
      this.looseOver(x + ROUND_LEGS, z, feet),
      this.looseOver(x - ROUND_LEGS, z, feet),
      this.looseOver(x, z + ROUND_LEGS, feet),
      this.looseOver(x, z - ROUND_LEGS, feet),
    ];
    return Math.max(0, ...sides);
  }

  /** Share of a jump's speed that legs held by this much snow still have in them: more than of a walk's. */
  jumpAt(x: number, z: number, feet: number): number {
    return Math.sqrt(paceIn(this.gripsAt(x, z, feet) / this.strength));
  }

  /** Whether a boot hardly marks what stands here: trodden, or frozen hard. */
  isFirmAt(x: number, z: number): boolean {
    return this.standsAt(x, z) - this.restsAt(x, z) < FIRM;
  }

  private looseOver(x: number, z: number, feet: number): number {
    return this.under.bedAt(x, z) + this.standsAt(x, z) - feet;
  }
}
