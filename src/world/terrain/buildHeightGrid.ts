import { buildTilesOffThread, type TilePlace } from "./buildTilesOffThread";
import { HeightGrid } from "./HeightGrid";
import { planLand } from "./landPlan";

/**
 * The island's height grid, planned and grown before anything stands on it.
 *
 * The springs and rivers are decided here, on this thread: a few thousand
 * samples of ground, worked out one at a time. Then every tile is grown in
 * parallel workers. Anything later that reads a tile not grown yet builds it
 * on the spot, so this only decides where the time goes, never what the
 * ground is.
 */
export async function buildHeightGrid(): Promise<HeightGrid> {
  const plan = planLand();
  const grid = new HeightGrid(plan);
  const tiles: TilePlace[] = [];
  for (let row = 0; row < grid.tilesAcross; row += 1) {
    for (let column = 0; column < grid.tilesAcross; column += 1) tiles.push([column, row]);
  }
  await buildTilesOffThread(plan, tiles, (column, row, tile) => grid.accept(column, row, tile));
  return grid;
}
