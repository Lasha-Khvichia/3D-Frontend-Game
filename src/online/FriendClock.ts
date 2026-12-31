import { REAL_SECONDS_PER_GAME_HOUR } from "../world/TimeOfDay";

/** Hours apart at which our clock is moved at once: a night slept, or the menu. A second of play is 0.02. */
const JUMPS_AT = 0.06;
/** Share of a smaller gap made up every step. */
const EASES = 0.02;

/**
 * The host's clock, as the guest keeps to it. The weather, the snow and the sky are all worked
 * out from the hour, so two games at one hour are under one sky without a word more.
 */
export class FriendClock {
  private hours: number;
  private running: boolean;

  constructor(hours: number, running: boolean) {
    this.hours = hours;
    this.running = running;
  }

  /** What the host's clock says now, heard every second. */
  tell(hours: number, running: boolean): void {
    this.hours = hours;
    this.running = running;
  }

  /** Our clock a step on from `own`. It waits rather than turn back a little: hours are only passed once. */
  next(own: number, seconds: number): number {
    const step = this.running ? seconds / REAL_SECONDS_PER_GAME_HOUR : 0;
    this.hours += step;
    const behind = this.hours - own;
    if (Math.abs(behind) > JUMPS_AT) return this.hours;
    return own + Math.max(0, step + (behind - step) * EASES);
  }
}
