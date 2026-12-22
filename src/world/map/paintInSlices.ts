/** Once the player is waiting, the milliseconds painted before the page may draw again. */
const HURRIED_SLICE_MS = 10;
/** The longest a slice waits for an idle moment before doing one piece anyway. */
const IDLE_CAP_MS = 100;

/**
 * Runs long work a piece at a time, so it never holds up a frame: in the
 * browser's idle moments, or in short slices one after the other once
 * `awaited` says the player is waiting for it.
 *
 * A piece is done in every slice whatever is left of the moment, so the work
 * ends even on a machine that is never idle.
 */
export function paintInSlices<Result>(
  work: Generator<void, Result, void>,
  awaited: () => boolean,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    const slice = (idleUntil: number): void => {
      const until = awaited() ? performance.now() + HURRIED_SLICE_MS : idleUntil;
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
      if (awaited()) window.setTimeout(() => slice(0));
      else whenIdle(slice);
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
