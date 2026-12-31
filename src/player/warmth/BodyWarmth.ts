import { clamp01, smoothStep } from "../../world/blend";
import { feltTemperature, type Surroundings } from "./feltTemperature";

/** Felt degrees at which a body in time loses all its warmth, and at which it keeps all of it. */
const LOSES_ALL = -14;
const KEEPS_ALL = 6;
/** Seconds in which most of the way there is gone: cooling, cooling in water, and warming up. */
const COOLS = 150;
const COOLS_IN_WATER = 45;
const WARMS = 24;
/** Seconds of the hardest rain, and of the inside of a cloud, that soak clothes through. */
const RAIN_SOAKS = 35;
const CLOUD_SOAKS = 90;
/** The share of that which snow does: most of it is brushed off. */
const SNOW_SOAKS = 0.2;
/** Seconds of standing in snow to the hips that soak clothes through. */
const DRIFT_SOAKS = 240;
/** Seconds in which clothes dry in mild air, and how much each degree a fire or the sun adds helps. */
const DRIES = 150;
const DRIED_BY_HEAT = 0.35;

/** Under each of these the cold is worse: seen, felt, and harmful. */
const CHILLY = 0.62;
const COLD = 0.36;
const FREEZING = 0.1;

/** What falls on the body, or it swims in. */
export type Soaking = {
  /** 0 to 1: how hard it falls on the body, and whether it is snow. */
  readonly falling: number;
  readonly isSnow: boolean;
  readonly inCloud: number;
};

export type Coldness = "warm" | "chilly" | "cold" | "freezing";

/**
 * How warm the player is, 1 to 0, and how wet their clothes are.
 *
 * Warmth goes slowly towards what the place they are in would leave them
 * with, and comes back quickly by a fire. What it costs to be without it is
 * decided in `src/game/feelTheAir.ts`.
 */
export class BodyWarmth {
  warmth = 1;
  wet = 0;
  /** What it feels like, in degrees of still, dry air. */
  felt = 10;

  /** Every step. */
  update(seconds: number, around: Omit<Surroundings, "wet">, soaking: Soaking): void {
    this.soak(seconds, around, soaking);
    this.felt = feltTemperature({ ...around, wet: this.wet });
    const keeps = smoothStep(LOSES_ALL, KEEPS_ALL, this.felt);
    const cools = around.water === null ? COOLS : COOLS_IN_WATER;
    const takes = keeps > this.warmth ? WARMS : cools;
    this.warmth += (keeps - this.warmth) * (1 - Math.exp(-seconds / takes));
  }

  get coldness(): Coldness {
    if (this.warmth >= CHILLY) return "warm";
    if (this.warmth >= COLD) return "chilly";
    return this.warmth >= FREEZING ? "cold" : "freezing";
  }

  /** Warm food, or a night under blankets: warmer by this share, at once. */
  warmUp(share: number): void {
    this.warmth = clamp01(this.warmth + share);
  }

  /** Warm and dry: after a night in bed, or carried home. */
  rest(): void {
    this.warmth = 1;
    this.wet = 0;
  }

  restore(warmth: number, wet: number): void {
    this.warmth = clamp01(warmth);
    this.wet = clamp01(wet);
  }

  private soak(seconds: number, around: Omit<Surroundings, "wet">, soaking: Soaking): void {
    if (around.water !== null) {
      this.wet = 1;
      return;
    }
    const falls = (soaking.falling * (soaking.isSnow ? SNOW_SOAKS : 1)) / RAIN_SOAKS;
    const heat = around.fire + 6 * around.sun;
    const dries = (clamp01((around.waist + 6) / 20) * (1 + DRIED_BY_HEAT * heat)) / DRIES;
    const drying = falls > 0 ? 0 : dries;
    this.wet = clamp01(
      this.wet +
        seconds * (falls + soaking.inCloud / CLOUD_SOAKS + around.snow / DRIFT_SOAKS - drying),
    );
  }
}
