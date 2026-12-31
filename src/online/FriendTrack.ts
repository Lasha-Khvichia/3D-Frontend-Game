import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Moment, Way } from "./friendMessages";

/** Milliseconds behind that the friend is shown: two places are then nearly always here to go between. */
const BEHIND = 120;
/** Places kept. At twenty a second this is over a second. */
const KEPT = 30;
/** Metres between two places at which they did not walk there: a bed, or the edge of the world. */
const JUMPED = 40;
/** Milliseconds the slowest message may drift our idea of their clock by, each. */
const DRIFT = 0.5;

/** The friend as they are to be shown at one step. */
export type Shown = {
  /** The middle of the body. */
  readonly at: Vector3;
  yaw: number;
  pitch: number;
  way: Way;
  paused: boolean;
};

const between = (from: number, to: number, share: number): number => from + (to - from) * share;

/** The short way round. */
function turned(from: number, to: number, share: number): number {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;
}

/**
 * Makes smooth movement of the places the friend sends.
 *
 * They come about twenty times a second, unevenly, and some never. So the friend is shown a
 * little in the past, always between two places that are already here.
 */
export class FriendTrack {
  private readonly moments: Moment[] = [];
  /** How far our clock is ahead of theirs, by the message that came quickest. */
  private ahead = Infinity;

  /** `now` is our own clock in milliseconds. A place older than the newest is dropped. */
  add(moment: Moment, now: number): void {
    const last = this.moments.at(-1);
    if (last && moment.at <= last.at) return;
    this.ahead = Math.min(now - moment.at, this.ahead + DRIFT);
    this.moments.push(moment);
    if (this.moments.length > KEPT) this.moments.shift();
  }

  /** Where they are at our `now`. False until something has come. */
  show(now: number, into: Shown): boolean {
    const { moments } = this;
    const newest = moments.at(-1);
    if (!newest) return false;
    const when = now - this.ahead - BEHIND;
    const next = moments.findIndex(({ at }) => at > when);
    // Past the newest they wait there; before the oldest, there.
    const to = next < 0 ? newest : moments[next]!;
    const from = moments[(next < 0 ? moments.length : next) - 1] ?? to;
    const jumped = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) > JUMPED;
    const share = to === from || jumped ? 1 : Math.min(1, (when - from.at) / (to.at - from.at));
    into.at.set(
      between(from.x, to.x, share),
      between(from.y, to.y, share),
      between(from.z, to.z, share),
    );
    into.yaw = turned(from.yaw, to.yaw, share);
    into.pitch = between(from.pitch, to.pitch, share);
    into.way = to.way;
    into.paused = newest.paused;
    return true;
  }
}
