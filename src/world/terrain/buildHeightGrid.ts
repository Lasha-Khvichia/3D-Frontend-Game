import { buildTilesOffThread, type TilePlace } from "./buildTilesOffThread";
import { CRESCENT_EXTENT, CRESCENT_RIVERS, loadCrescent } from "./crescent";
import { ISLAND_EXTENT } from "./gridExtent";
import { HeightGrid } from "./HeightGrid";
import { planLand } from "./landPlan";
import { RIVER_COURSES } from "./rivers/riverCourses";

/**
 * Which world's ground to grow: today's island, or the Crescent round it
 * (Frisland, about 50 km² of land), which is still being drafted.
 */
export type WorldName = "island" | "crescent";

/**
 * A world's height grid, planned and grown before anything stands on it.
 *
 * The Crescent's painted map is fetched and read first; today's island needs
 * nothing fetched.
 *
 * The springs and rivers are decided here, on this thread: a few thousand
 * samples of ground, worked out one at a time. Then every tile is grown in
 * parallel workers. Anything later that reads a tile not grown yet builds it
 * on the spot, so this only decides where the time goes, never what the
 * ground is.
 */
export async function buildHeightGrid(world: WorldName): Promise<HeightGrid> {
  const painted = world === "crescent" ? await loadCrescent() : null;
  const plan = painted
    ? planLand(CRESCENT_EXTENT, painted, CRESCENT_RIVERS)
    : planLand(ISLAND_EXTENT, null, RIVER_COURSES);
  const grid = new HeightGrid(plan);
  const tiles: TilePlace[] = [];
  for (let row = 0; row < grid.tilesDown; row += 1) {
    for (let column = 0; column < grid.tilesAcross; column += 1) tiles.push([column, row]);
  }
  await buildTilesOffThread(plan, tiles, (column, row, tile) => grid.accept(column, row, tile));
  return grid;
}
