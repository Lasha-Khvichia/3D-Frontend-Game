import { tileCounts } from "./buildGroundTile";
import { CRESCENT_EXTENT, CRESCENT_RIVERS, loadCrescent } from "./crescent";
import { ISLAND_EXTENT } from "./gridExtent";
import { HeightGrid } from "./HeightGrid";
import { keptTiles } from "./keptTiles";
import { planLand } from "./landPlan";
import { RIVER_COURSES } from "./rivers/riverCourses";
import { TileWorkers, type TilePlace } from "./TileWorkers";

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
 * samples of ground, worked out one at a time. Then workers grow the tiles
 * held for the whole game (the settlements' country and the rivers), and this
 * waits for those alone. Where that is not every tile, the workers go on to
 * the whole world's coarse ground while the rest of the world is built, and
 * grow the other tiles as the player nears them.
 */
export async function buildHeightGrid(world: WorldName): Promise<HeightGrid> {
  const painted = world === "crescent" ? await loadCrescent() : null;
  const plan = painted
    ? planLand(CRESCENT_EXTENT, painted, CRESCENT_RIVERS)
    : planLand(ISLAND_EXTENT, null, RIVER_COURSES);
  const workers = new TileWorkers(plan);
  const { tilesAcross, tilesDown } = tileCounts(plan.extent);
  const kept = keptTiles(plan, tilesAcross, tilesDown);
  const places: TilePlace[] = [];
  kept.forEach((keep, tile) => {
    if (keep) places.push([tile % tilesAcross, Math.floor(tile / tilesAcross)]);
  });
  const everyTile = places.length === kept.length;
  const tiles = workers.growTiles(places);
  const coarse = everyTile ? null : workers.growCoarse();
  const grown = await tiles;
  // Every tile is here: nothing more will be asked of the workers.
  if (everyTile) workers.dispose();
  const grid = new HeightGrid(plan, kept, workers, coarse);
  for (const { column, row, tile } of grown) grid.accept(column, row, tile);
  return grid;
}
