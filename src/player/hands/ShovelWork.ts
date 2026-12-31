/** Seconds: a whole dig, the moment the blade is full, a whole throw, and the moment the snow leaves it. */
const DIG = 0.95;
const BITE = 0.42;
const THROW = 0.6;
const RELEASE = 0.27;

/** What the shovel did this step, for the snow to answer. */
export type ShovelMoment = "bite" | "release" | "drop" | null;
export type ShovelPhase = "rest" | "dig" | "loaded" | "throw";

/**
 * The shovel's round of work: push in, lift, hold, throw. Snow stays on the
 * blade for as long as it is held, and has to be thrown before the next cut.
 *
 * Counted in simulation seconds like the sword's swing, so it stops with
 * everything else when the game is paused.
 */
export class ShovelWork {
  phase: ShovelPhase = "rest";
  /** Cubic metres on the blade. */
  load = 0;
  private time = 0;

  /** `asked` is a click; `holding` whether the shovel is in hand. */
  update(seconds: number, asked: boolean, holding: boolean): ShovelMoment {
    if (!holding) return this.putAway();
    const before = this.time;
    this.time += seconds;
    const passes = (moment: number): boolean => before < moment && this.time >= moment;
    switch (this.phase) {
      case "rest":
        if (asked) this.begin("dig");
        return null;
      case "loaded":
        if (asked) this.begin("throw");
        return null;
      case "dig":
        if (this.time >= DIG) this.begin(this.load > 0 ? "loaded" : "rest");
        return passes(BITE) ? "bite" : null;
      case "throw":
        // Snow still on it was never let go of: it has to be thrown again.
        if (this.time >= THROW) this.begin(this.load > 0 ? "loaded" : "rest");
        return passes(RELEASE) ? "release" : null;
    }
  }

  /** 0 to 1 through a dig or a throw. */
  get progress(): number {
    if (this.phase === "dig") return Math.min(1, this.time / DIG);
    return this.phase === "throw" ? Math.min(1, this.time / THROW) : 0;
  }

  /** Takes the load off the blade. */
  empty(): number {
    const { load } = this;
    this.load = 0;
    return load;
  }

  private putAway(): ShovelMoment {
    this.begin("rest");
    return this.load > 0 ? "drop" : null;
  }

  private begin(phase: ShovelPhase): void {
    this.phase = phase;
    this.time = 0;
  }
}
