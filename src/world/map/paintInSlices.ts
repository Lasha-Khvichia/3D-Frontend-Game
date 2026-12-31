/**
 * How soon the work is wanted. `whenever`: only idle moments are used, and a busy machine
 * has few. `soon`: a little between every two frames, too little to be felt in play.
 * `now`: the player is waiting and the game stands still.
 */
export type Haste = "whenever" | "soon" | "now";

/** The milliseconds painted before the page may draw again, and the pause after them. */
const SLICES = { soon: { work: 3, pause: 16 }, now: { work: 10, pause: 0 } } as const;
/** The longest a slice waits for an idle moment before doing one piece anyway. */
const IDLE_CAP_MS = 100;

/**
 * Runs long work a piece at a time, so it never holds up a frame: in the
 * browser's idle moments, or in short slices once `haste` says it is wanted.
 *
 * A piece is done in every slice whatever is left of the moment, so the work
 * ends even on a machine that is never idle.
 */
export function paintInSlices<Result>(
  work: Generator<void, Result, void>,
  haste: () => Haste,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    const slice = (idleUntil: number): void => {
      const wanted = haste();
      const until = wanted === "whenever" ? idleUntil : performance.now() + SLICES[wanted].work;
      try {
        do {
          const piece = work.next();
          if (piece.done) {
            resolve(piece.value);
            return;
          }
        } while (performance.now() < until);
      } catch (error) {
        reject(error);
        return;
      }
      next();
    };
    const next = (): void => {
      const wanted = haste();
      if (wanted === "whenever") whenIdle(slice);
      else window.setTimeout(() => slice(0), SLICES[wanted].pause);
    };
    next();
  });
}

/** Calls back in the next idle moment with when it ends, or soon where the browser cannot tell. */
function whenIdle(run: (idleUntil: number) => void): void {
  if (typeof window.requestIdleCallback !== "function") {
    window.setTimeout(() => run(0), IDLE_CAP_MS);
    return;
  }
  window.requestIdleCallback((moment) => run(performance.now() + moment.timeRemaining() - 1), {
    timeout: IDLE_CAP_MS,
  });
}
