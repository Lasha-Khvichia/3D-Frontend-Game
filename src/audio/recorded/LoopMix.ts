import type { RecordedLoop } from "./RecordedLoop";
import type { RecordedSounds } from "./RecordedSounds";
import type { Looping } from "./takeNames";

/**
 * One sound of the world made of several loops, such as rain, which is a
 * drizzle that turns into a downpour. Whichever of them has no recording is
 * left to the sound made in code.
 */
export class LoopMix {
  private readonly loops: readonly (readonly [Looping, RecordedLoop])[];

  constructor(recorded: RecordedSounds, into: AudioNode, whats: readonly Looping[]) {
    this.loops = whats.map((what) => [what, recorded.loop(what, into)] as const);
  }

  /**
   * Moves the mix to `level`, split by `shares`, which add up to 1. Answers
   * how loud the made sound must be, 0 to 1, for the share no recording has.
   */
  fade(level: number, shares: Partial<Record<Looping, number>>, ease: number): number {
    let missing = 1;
    for (const [what, loop] of this.loops) {
      const share = shares[what] ?? 0;
      if (loop.ready) missing -= share;
      // Equal power, so the middle of a change is as loud as either end.
      loop.fade(level * Math.sqrt(share), ease);
    }
    return Math.sqrt(Math.max(0, missing));
  }
}
