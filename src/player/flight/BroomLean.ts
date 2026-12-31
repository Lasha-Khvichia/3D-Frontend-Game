import { lerp } from "../../world/blend";

/** Radians of lean per radian a second of turn, for each metre a second of pace. */
const INTO_A_TURN = 0.014;
/** Lean from drifting sideways, and the most a turn may lean the view. */
const INTO_A_DRIFT = 0.12;
const MOST = 0.45;
/** How quickly the lean, and the broom's nose, come to where they belong, per second. */
const LEANS = 4;
const NOSES = 5;
/** The share of the look's tilt the broom follows, and what Space and Shift add to it. */
const NOSE_FOLLOWS = 0.8;
const NOSE_LIFTS = 0.18;
/** Metres a second past which a turn leans it no further: at a rocket's pace every twitch would throw it over. */
const LEANS_UP_TO = 40;
/** Radians it shakes either way with the rocket at full push, and how fast, in radians a second. */
const SHAKES = 0.007;
/** Times harder it shakes on going through the speed of sound, and how quickly that dies away, per second. */
const JOLTS = 6;
const JOLT_DIES = 4;
const SHAKINGS = [71, 113] as const;

/**
 * How the broom lies in the air: leaned into a turn, its nose up in a climb
 * and down in a dive. Its last two steps are kept, to be drawn between.
 */
export class BroomLean {
  /** Radians of roll: positive leans to the left. */
  roll = 0;
  /** Radians the broom points down; negative is up. */
  nose = 0;
  private yaw = 0;
  /** The lean without the rocket's shaking. */
  private leaned = 0;
  private seconds = 0;
  private jolted = 0;
  private readonly was = { roll: 0, nose: 0 };

  /** Through the speed of sound: a hard shake that dies away. */
  jolt(): void {
    this.jolted = JOLTS;
  }

  /** Faces a new way without leaning into it. */
  face(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.nose = pitch * NOSE_FOLLOWS;
    this.was.nose = this.nose;
  }

  fly(
    seconds: number,
    look: { readonly yaw: number; readonly pitch: number },
    pace: number,
    strafe: number,
    upDown: number,
    thrown: number,
    thrust: number,
  ): void {
    this.keep();
    this.seconds += seconds;
    const turning = (look.yaw - this.yaw) / seconds;
    this.yaw = look.yaw;
    const felt = Math.min(pace, LEANS_UP_TO);
    const turned = -turning * felt * INTO_A_TURN - strafe * INTO_A_DRIFT;
    const wanted = Math.min(MOST, Math.max(-MOST, turned)) + thrown;
    this.leaned += (wanted - this.leaned) * (1 - Math.exp(-LEANS * seconds));
    const [quick, quicker] = SHAKINGS;
    const shaken = Math.sin(this.seconds * quick) + Math.sin(this.seconds * quicker);
    this.jolted *= Math.exp(-JOLT_DIES * seconds);
    this.roll = this.leaned + (shaken / 2) * SHAKES * (thrust + this.jolted);
    const nose = look.pitch * NOSE_FOLLOWS - upDown * NOSE_LIFTS;
    this.nose += (nose - this.nose) * (1 - Math.exp(-NOSES * seconds));
  }

  /** Off the broom: upright again, not at once. */
  rest(seconds: number): void {
    this.keep();
    this.leaned *= Math.exp(-LEANS * seconds);
    if (Math.abs(this.leaned) < 1e-4) this.leaned = 0;
    this.roll = this.leaned;
  }

  /** The roll `progress` of the way between the last two steps, and the nose. */
  rollAt(progress: number): number {
    return lerp(this.was.roll, this.roll, progress);
  }

  noseAt(progress: number): number {
    return lerp(this.was.nose, this.nose, progress);
  }

  private keep(): void {
    this.was.roll = this.roll;
    this.was.nose = this.nose;
  }
}
