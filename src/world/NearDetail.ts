import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { smoothStep } from "./blend";

/** Metres a second over the ground at which what lies close begins to blur, and at which none of it can be made out. */
const BLURS_FROM = 42;
const BLURRED_AT = 60;
/** Seconds for all of it to go, and to come back: it has to be laid out again first. */
const GOES_IN = 0.4;
const COMES_BACK_IN = 1.3;
/** Further than this in one step is a teleport, not a speed. */
const TELEPORTED = 20;

/**
 * How much of what lies within some fifty metres can be seen: the blades of
 * grass, and the shape of the snow. All of it on foot, none at a rocket's
 * speed, where it is a blur that costs more than the rest of the world:
 * laid out afresh every step, the grass alone took 13 ms.
 */
export class NearDetail {
  /** 1 on foot, 0 while the ground goes by too fast. */
  shown = 1;
  private x = Number.NaN;
  private z = Number.NaN;

  /** Every step, after the player has moved. */
  update(seconds: number, eye: Vector3): void {
    const moved = Math.hypot(eye.x - this.x, eye.z - this.z);
    this.x = eye.x;
    this.z = eye.z;
    if (!(moved < TELEPORTED)) {
      this.shown = 1;
      return;
    }
    const wanted = 1 - smoothStep(BLURS_FROM, BLURRED_AT, moved / seconds);
    const most = seconds / (wanted < this.shown ? GOES_IN : COMES_BACK_IN);
    this.shown += Math.min(most, Math.max(-most, wanted - this.shown));
  }
}
