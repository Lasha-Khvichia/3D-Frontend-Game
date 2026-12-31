import { awayFrom, roadField, roadsRound, ROAD_HALF_WIDTH } from "./roadField";

/**
 * Metres from the nearest road's edge, or Infinity where no road has been
 * laid yet.
 *
 * Used by everything scattered over the island — trees, stones — to keep out
 * of the way. They are placed after the roads for exactly this reason: the
 * roads are worked out while the terrain is built, and a scatter that asked
 * before that would be told there were none.
 */
export function awayFromRoad(x: number, z: number): number {
  let nearest = Infinity;
  for (const segment of roadField.segments) {
    const half = segment.halfWidth ?? ROAD_HALF_WIDTH;
    const away = awayFrom(segment, x, z) - half;
    if (away < nearest) nearest = away;
  }
  return nearest;
}

/**
 * Whether a road's edge is nearer than `within` metres: the same answer as
 * `awayFromRoad(x, z) < within`, measuring only the segments in the squares
 * round the place and not all eight hundred. Planting the forests asks this
 * for every tree, and took over a second of the loading before.
 */
export function nearRoad(x: number, z: number, within: number): boolean {
  return roadsRound(x, z, within).some(
    (segment) => awayFrom(segment, x, z) - (segment.halfWidth ?? ROAD_HALF_WIDTH) < within,
  );
}
