import type { ForestGround } from "./ForestGround";
import { plantPlot, type ForestTree } from "./plantPlot";

/** Metres along a side of one plot. */
const PLOT = 64;
/** A plot is planted once it comes this near, and forgotten only this much further off. */
const AHEAD = 40;
const LEFT_BEHIND = 130;
/** Milliseconds of a step that planting may take. A plot takes a tenth of one to a third. */
const BUDGET_MS = 0.7;
/** Metres the eye goes, or steps that pass, before the list of plots to plant is made again. */
const LOOK_AGAIN = 24;
const STEPS_BETWEEN = 45;

export type Plot = {
  readonly column: number;
  readonly row: number;
  readonly trees: readonly ForestTree[];
  /** Planted from the coarse ground, for want of the fine. */
  readonly rough: boolean;
};
type Eye = Readonly<{ x: number; z: number }>;
type Place = { readonly column: number; readonly row: number };

/** Told of every plot with trees on it as it is planted, and as it goes. */
export type PlotListener = { planted(plot: Plot): void; cleared(plot: Plot): void };

/**
 * The forests round the player, planted a plot at a time as far as the player
 * can see and forgotten behind them. A plot is the same whenever it is
 * planted, so nothing about it needs keeping.
 */
export class ForestPlots {
  private readonly plots = new Map<number, Plot>();
  /** Plots in reach that are not planted yet, the nearest last. */
  private due: Place[] = [];
  private lookedFrom = { x: Infinity, z: Infinity, reach: 0 };
  private steps = 0;

  constructor(
    private readonly ground: ForestGround,
    private readonly listener: PlotListener,
  ) {}

  /** A little planting, the nearest first. */
  update(eye: Eye, reach: number, budget = BUDGET_MS): void {
    this.lookRound(eye, reach);
    if (this.due.length === 0) return;
    const started = performance.now();
    do {
      this.plant(this.due.pop()!);
    } while (this.due.length > 0 && performance.now() - started < budget);
  }

  /** Everything in reach at once, for the first frame and after a teleport. */
  prime(eye: Eye, reach: number): void {
    this.lookedFrom.x = Infinity;
    this.update(eye, reach, Infinity);
  }

  /** Every tree on the plots with any ground within so many metres. */
  treesAround(eye: Eye, within: number): ForestTree[] {
    const trees: ForestTree[] = [];
    const toRow = plotAt(eye.z + within);
    const toColumn = plotAt(eye.x + within);
    for (let row = plotAt(eye.z - within); row <= toRow; row += 1) {
      for (let column = plotAt(eye.x - within); column <= toColumn; column += 1) {
        for (const tree of this.plots.get(keyOf(column, row))?.trees ?? [])
          if (Math.hypot(tree.x - eye.x, tree.z - eye.z) < within) trees.push(tree);
      }
    }
    return trees;
  }

  private lookRound(eye: Eye, reach: number): void {
    const from = this.lookedFrom;
    this.steps += 1;
    const near = from.reach === reach && Math.hypot(eye.x - from.x, eye.z - from.z) < LOOK_AGAIN;
    if (near && this.steps < STEPS_BETWEEN) return;
    this.steps = 0;
    this.lookedFrom = { x: eye.x, z: eye.z, reach };
    this.due = [];
    for (const [key, plot] of this.plots) {
      if (distanceTo(eye, plot) >= reach + LEFT_BEHIND) this.clear(key, plot);
      else if (plot.rough && this.isGrown(plot)) this.due.push(plot);
    }
    const within = reach + AHEAD;
    for (let row = plotAt(eye.z - within); row <= plotAt(eye.z + within); row += 1) {
      for (let column = plotAt(eye.x - within); column <= plotAt(eye.x + within); column += 1) {
        const place = { column, row };
        if (this.plots.has(keyOf(column, row)) || distanceTo(eye, place) >= within) continue;
        this.due.push(place);
      }
    }
    this.due.sort((a, b) => distanceTo(eye, b) - distanceTo(eye, a));
  }

  private isGrown({ column, row }: Place): boolean {
    return this.ground.isGrown(column * PLOT, row * PLOT, PLOT);
  }

  private plant({ column, row }: Place): void {
    const under = this.ground.under(column * PLOT, row * PLOT, PLOT);
    // No ground of any kind yet: the next look round asks again.
    if (!under) return;
    const key = keyOf(column, row);
    const was = this.plots.get(key);
    if (was) this.clear(key, was);
    const trees = plantPlot(column, row, PLOT, under.ground, under.room);
    const plot = { column, row, trees, rough: under.rough };
    this.plots.set(key, plot);
    if (trees.length > 0) this.listener.planted(plot);
  }

  private clear(key: number, plot: Plot): void {
    this.plots.delete(key);
    if (plot.trees.length > 0) this.listener.cleared(plot);
  }
}

const plotAt = (metres: number): number => Math.floor(metres / PLOT);
const keyOf = (column: number, row: number): number => (row + 4096) * 8192 + column + 4096;

/** Metres to the nearest ground of a plot. */
function distanceTo(eye: Eye, { column, row }: Place): number {
  const dx = Math.max(column * PLOT - eye.x, 0, eye.x - (column + 1) * PLOT);
  const dz = Math.max(row * PLOT - eye.z, 0, eye.z - (row + 1) * PLOT);
  return Math.hypot(dx, dz);
}
