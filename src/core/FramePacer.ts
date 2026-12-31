import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";

/** The fewest frames a second a held pace goes down to: 60, with room for a screen of 59.9. */
const SLOWEST_PACE_MS = 1000 / 60;
const ROOM = 0.1;
/**
 * Screen refreshes the refresh time is judged over. A slow frame makes a gap of several,
 * and the frame after it can come early, so one refresh is a short gap but not the shortest.
 */
const WATCHED = 90;
const SHORT_SHARE = 0.1;
/** Closer together than this is not a screen refreshing. */
const SHORTEST_REFRESH_MS = 2;

/**
 * Asks the browser for frames in the engine's place, and can let some go by.
 *
 * Held steady, a fast screen draws every second, third or fourth refresh, never
 * fewer than 60 a second: 72 on a 144 Hz screen. Always the same number of
 * refreshes apart, because Babylon's own `maxFPS` of 60 on that screen would
 * draw after two refreshes, then after three, and motion would shake.
 *
 * A refresh let go by is one the engine never hears of, so the time between two
 * frames stays true for everything that reads it.
 */
export class FramePacer {
  private steady = false;
  private lastRefresh = 0;
  private lastDrawn = 0;
  private readonly gaps: number[] = [];
  private pending = 0;

  constructor(engine: AbstractEngine) {
    engine.customAnimationFrameRequester = {
      requestAnimationFrame: (draw: FrameRequestCallback) => {
        this.wait(draw);
        return this.pending;
      },
      cancelAnimationFrame: () => window.cancelAnimationFrame(this.pending),
    };
  }

  setSteady(on: boolean): void {
    this.steady = on;
  }

  private wait(draw: FrameRequestCallback): void {
    this.pending = window.requestAnimationFrame((now) => {
      this.watch(now);
      if (this.steady && now - this.lastDrawn < this.shortestWait()) return this.wait(draw);
      this.lastDrawn = now;
      draw(now);
    });
  }

  private watch(now: number): void {
    const gap = now - this.lastRefresh;
    this.lastRefresh = now;
    if (gap < SHORTEST_REFRESH_MS) return;
    this.gaps.push(gap);
    if (this.gaps.length > WATCHED) this.gaps.shift();
  }

  /**
   * Half a refresh under the time between two frames. Counted from the last frame, not in
   * refreshes let go by: a frame that took longer than one had already used one up.
   */
  private shortestWait(): number {
    const gaps = [...this.gaps].sort((a, b) => a - b);
    const refresh = gaps[Math.floor(gaps.length * SHORT_SHARE)] ?? SLOWEST_PACE_MS;
    const refreshes = Math.max(1, Math.floor(SLOWEST_PACE_MS / refresh + ROOM));
    return (refreshes - 0.5) * refresh;
  }
}
