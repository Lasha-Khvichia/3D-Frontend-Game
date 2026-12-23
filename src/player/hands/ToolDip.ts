import { Vector3 } from "@babylonjs/core/Maths/math.vector";

/** Seconds down to the work and back. Quick enough to keep up with a run of squares. */
const LASTS = 0.34;
/** Metres the hand goes down and out at the lowest, and radians the thing in it tips. */
const DOWN = 0.13;
const OUT = 0.1;
const TIP = 0.42;

/**
 * The hand going to the ground and back when it does something there: hoeing,
 * sowing, watering, reaping, and raising food to eat. One movement for them
 * all. It is only seen: the work itself is done on the step the key is pressed.
 */
export class ToolDip {
  private left = 0;
  readonly offset = new Vector3();
  /** Radians the thing in hand tips forward. */
  tip = 0;

  start(): void {
    this.left = LASTS;
  }

  /** Every step, before the hands are placed. */
  update(seconds: number): void {
    this.left = Math.max(0, this.left - seconds);
    const share = Math.sin((this.left / LASTS) * Math.PI);
    this.offset.set(0, -DOWN * share, OUT * share);
    this.tip = TIP * share;
  }
}
