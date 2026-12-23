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
  private readonly was = { roll: 0, nose: 0 };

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
  ): void {
    this.keep();
    const turning = (look.yaw - this.yaw) / seconds;
    this.yaw = look.yaw;
    const turned = -turning * pace * INTO_A_TURN - strafe * INTO_A_DRIFT;
    const wanted = Math.min(MOST, Math.max(-MOST, turned)) + thrown;
    this.roll += (wanted - this.roll) * (1 - Math.exp(-LEANS * seconds));
    const nose = look.pitch * NOSE_FOLLOWS - upDown * NOSE_LIFTS;
    this.nose += (nose - this.nose) * (1 - Math.exp(-NOSES * seconds));
  }

  /** Off the broom: upright again, not at once. */
  rest(seconds: number): void {
    this.keep();
    this.roll *= Math.exp(-LEANS * seconds);
    if (Math.abs(this.roll) < 1e-4) this.roll = 0;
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
