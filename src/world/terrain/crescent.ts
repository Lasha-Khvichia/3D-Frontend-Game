import { TILE_SAMPLES } from "./buildGroundTile";
import type { GridExtent } from "./gridExtent";
import { paintLand, type PaintedLand } from "./paintedLand";
import { readHeightPng } from "./readHeightPng";
import { RIVER_COURSES, type RiverCourse } from "./rivers/riverCourses";

/**
 * The Crescent's height map: 832 × 704 pixels, 16 m apart, the north-west
 * corner first. Drafted from the design plan's map; repaint it in any tool
 * that writes 16-bit greyscale PNG. A value is centimetres above 100 m below
 * the sea, so 10000 is the waterline and the coast is wherever the painted
 * ground crosses it.
 */
const MAP_PATH = "terrain/crescent-height.png";
const MAP_WEST_X = -2560;
const MAP_NORTH_Z = 6128;
const MAP_CELL = 16;

/**
 * Where the Crescent's height grid lies: 26 × 22 tiles of 512 m, from the
 * Abbey's islet in the west to the Thornwood's coves in the east. Today's
 * island stays where it always was, in the western horn, so its samples are
 * the same samples in both worlds.
 */
export const CRESCENT_EXTENT: GridExtent = {
  originX: -2560,
  originZ: -5120,
  columns: 26 * TILE_SAMPLES,
  rows: 22 * TILE_SAMPLES,
};

/**
 * Where today's three rivers run on to. The Crescent's land stands round
 * today's island, so their old mouths are inland now; each is carried on to
 * the new coast and about 250 m out to sea, as every river ended before.
 */
const NEW_MOUTHS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  westwater: [[-1420, 40]],
  northbrook: [
    [1400, 470],
    [1720, 120],
  ],
  southrun: [[-1770, -510]],
};

/** Today's rivers, as they run through the Crescent. */
export const CRESCENT_RIVERS: readonly RiverCourse[] = RIVER_COURSES.map((course) => ({
  ...course,
  points: [...course.points, ...(NEW_MOUTHS[course.name] ?? [])],
}));

/** Fetches and reads the Crescent's height map, ready to be joined to today's island. */
export async function loadCrescent(): Promise<PaintedLand> {
  const response = await fetch(`${import.meta.env.BASE_URL}${MAP_PATH}`);
  if (!response.ok) throw new Error(`The Crescent's height map is missing (${response.status}).`);
  const map = await readHeightPng(await response.arrayBuffer());
  return paintLand(map, MAP_WEST_X, MAP_NORTH_Z, MAP_CELL);
}
