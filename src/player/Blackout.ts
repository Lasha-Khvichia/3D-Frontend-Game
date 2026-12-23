import { publishStats, readStats } from "../ui/bridge";

/**
 * Seconds to fade to black, to stay black before and after the move, and to
 * come back. It stays black after it because the world round the new place is
 * built then, and the snow and the crops catch up with the new hour.
 */
const FALL = 1.3;
const BEFORE = 0.3;
const AFTER = 0.8;
const RISE = 1.6;

/**
 * The screen going black and coming back somewhere else, on another morning:
 * knocked down by a boar, or asleep in bed.
 *
 * Counted in simulation seconds, so pausing in the middle of it holds it.
 * The move happens while the screen is black — a teleport and a jump of the
 * clock are not things to watch — and the overlay is told only at the two
 * edges, never every step. A long frame does not count as seconds here, so the
 * light comes back only when the work is done.
 */
export class Blackout {
  private phase: "awake" | "falling" | "moved" | "rising" = "awake";
  private time = 0;
  private inTheDark: () => void = () => {};

  /** True from the moment you go under until you can see again. */
  get out(): boolean {
    return this.phase !== "awake";
  }

  /** `words` stand on the dark screen; `inTheDark` is called once, when nothing can be seen. */
  start(words: string, inTheDark: () => void): void {
    if (this.phase !== "awake") return;
    this.phase = "falling";
    this.time = 0;
    this.inTheDark = inTheDark;
    publishStats({ blackout: { dark: true, words } });
  }

  update(seconds: number): void {
    if (this.phase === "awake") return;
    this.time += seconds;
    if (this.phase === "falling" && this.time >= FALL + BEFORE) {
      this.inTheDark();
      this.enter("moved");
    } else if (this.phase === "moved" && this.time >= AFTER) {
      this.enter("rising");
      // The words stay as they fade out with the dark.
      publishStats({ blackout: { ...readStats().blackout, dark: false } });
    } else if (this.phase === "rising" && this.time >= RISE) {
      this.phase = "awake";
    }
  }

  private enter(phase: "moved" | "rising"): void {
    this.phase = phase;
    this.time = 0;
  }
}
