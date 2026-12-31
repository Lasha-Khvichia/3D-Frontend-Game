import { coarseFooting } from "../terrain/coarseFooting";
import type { Ground } from "../terrain/Ground";
import type { Terrain } from "../terrain/Terrain";
import { RoomForTree, type Standing } from "./roomForTree";

/** The ground a plot is planted on, and what it says about where a tree may stand. */
export type PlotGround = {
  readonly ground: Ground;
  readonly room: RoomForTree;
  /** Read from the whole world's coarse ground: to be planted again when the fine has grown. */
  readonly rough: boolean;
};

/**
 * Chooses which ground a plot of forest is planted on.
 *
 * On a bigger world most of the ground is not grown until the player comes
 * near, and asking for it would grow it at once, on the page. A forest is
 * seen from much further off, so there it is planted from the coarse ground
 * first, and again when the fine arrives, before anybody is near enough to
 * see a tree move by the half metre between the two.
 */
export class ForestGround {
  private readonly fine: PlotGround;
  private coarse: PlotGround | null = null;

  constructor(
    private readonly terrain: Terrain,
    stones: readonly Standing[],
  ) {
    const { grid } = terrain;
    this.fine = {
      ground: terrain,
      room: new RoomForTree(terrain, grid.plan, stones),
      rough: false,
    };
    if (grid.holdsEveryTile) return;
    void grid.coarse.then((heights) => {
      const ground = coarseFooting(terrain, heights);
      this.coarse = { ground, room: new RoomForTree(ground, grid.plan, stones), rough: true };
    });
  }

  /** Whether the fine ground of a square is here. `west` and `south` are its low corner. */
  isGrown(west: number, south: number, metres: number): boolean {
    const { grid } = this.terrain;
    if (grid.holdsEveryTile) return true;
    const low = grid.locate(west, south);
    const high = grid.locate(west + metres, south + metres);
    return grid.hasGrown(low.column - 1, low.row - 1, high.column + 2, high.row + 2);
  }

  /** The best ground there is for a square now, or null if none has come yet. */
  under(west: number, south: number, metres: number): PlotGround | null {
    return this.isGrown(west, south, metres) ? this.fine : this.coarse;
  }
}
