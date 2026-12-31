import { Quaternion } from "@babylonjs/core/Maths/math.vector";
import { Figure } from "./body/Figure";
import { jointIndex } from "./body/joints";
import type { Doing } from "./day/homePlaces";
import { chop, LOG_TAKES, type Chopping } from "./poses/chop";
import { sit, sleep, stand, warmHands } from "./poses/rest";
import { ride } from "./poses/ride";
import { STRIDE, swingAt, walk } from "./poses/walk";

export type Motion = Doing | "walk" | "ride";

/** Seconds from one way of holding himself to another. Sitting down and lying down take longer. */
const CHANGES_IN = 0.45;
const SETTLES_IN = 1.1;
/** How far his head turns after somebody, and how quickly. */
const NECK = 1.15;
const HEAD_FOLLOWS = 3.2;
/** He walks slower than this only by standing. */
const STANDS_STILL = 0.12;

const [NECK_JOINT, HEAD_JOINT] = [jointIndex("neck_01"), jointIndex("head")];
const turn = new Quaternion();

/**
 * How he holds himself: which movement he is in, how far through it, the change
 * from the one before, and where his head is turned.
 */
export class Bearing {
  readonly figure = new Figure();
  /** Seconds into splitting this log. */
  chopTime = 0;
  private readonly before = new Figure();
  private motion: Motion = "stand";
  private sinceChange = 10;
  private changesIn = CHANGES_IN;
  /** Whole rounds of both legs he has walked. */
  private rounds = 0;
  private headTurn = 0;
  private headTilt = 0;

  get now(): Motion {
    return this.motion;
  }

  /** Whether he has finished changing from one movement to the next. */
  get isSettled(): boolean {
    return this.sinceChange >= this.changesIn;
  }

  /** How much of the change is done, 0 to 1, eased. */
  get changed(): number {
    const t = Math.min(1, this.sinceChange / this.changesIn);
    return t * t * (3 - 2 * t);
  }

  take(motion: Motion, atOnce = false): void {
    if (motion === this.motion) return;
    const low = [motion, this.motion].some((one) => one === "sit" || one === "sleep");
    this.changesIn = low ? SETTLES_IN : CHANGES_IN;
    this.before.copyFrom(this.figure);
    this.motion = motion;
    this.sinceChange = atOnce ? this.changesIn : 0;
    if (motion === "chop") this.chopTime = 0;
  }

  /** Works out this step's pose. `top` is what he sits or lies on; `axe` is filled while he chops. */
  pose(seconds: number, time: number, speed: number, top: number, axe: Chopping): void {
    const { figure } = this;
    this.sinceChange += seconds;
    switch (this.motion) {
      case "walk": {
        const swing = swingAt(speed);
        this.rounds += (speed * seconds) / (STRIDE * swing);
        if (speed > STANDS_STILL) walk(figure, this.rounds, swing);
        else stand(figure, time);
        break;
      }
      case "stand":
        stand(figure, time);
        break;
      case "warm":
        warmHands(figure, time);
        break;
      case "sit":
        sit(figure, time, top);
        break;
      case "sleep":
        sleep(figure, time, top);
        break;
      case "ride":
        ride(figure, time, top);
        break;
      case "chop":
        this.chopTime = (this.chopTime + seconds) % LOG_TAKES;
        chop(figure, this.chopTime, axe);
        break;
    }
    if (!this.isSettled) {
      // From how he was, on to how he is now.
      mixed.copyFrom(this.before);
      mixed.blend(figure, this.changed);
      figure.copyFrom(mixed);
    }
  }

  /** Turns his head after something, given as he sees it; null lets it go back. */
  look(right: number | null, up: number, seconds: number): void {
    const sees = right !== null && Math.abs(right) < NECK * 1.5;
    const wanted = sees ? Math.max(-NECK, Math.min(NECK, right)) : 0;
    const share = Math.min(1, seconds * HEAD_FOLLOWS);
    this.headTurn += (wanted - this.headTurn) * share;
    this.headTilt += ((sees ? Math.max(-0.5, Math.min(0.5, up)) : 0) - this.headTilt) * share;
    if (Math.abs(this.headTurn) + Math.abs(this.headTilt) < 0.002) return;
    for (const [joint, part] of [
      [NECK_JOINT, 0.42],
      [HEAD_JOINT, 0.58],
    ] as const) {
      const own = this.figure.turns[joint]!;
      Quaternion.RotationYawPitchRollToRef(this.headTurn * part, -this.headTilt * part, 0, turn);
      turn.multiplyToRef(own, own);
    }
  }
}

const mixed = new Figure();
