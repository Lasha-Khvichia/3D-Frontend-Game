import { awayFrom, pastEveryRoad, roadField, ROAD_HALF_WIDTH } from "./roadField";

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
 * `awayFromRoad(x, z) < within`. Far from every road it is known at once,
 * without measuring all eight hundred segments — which is what made a tile
 * of stones past the island cost two milliseconds. The centimetre to spare
 * keeps rounding from ever giving a different answer.
 */
export function nearRoad(x: number, z: number, within: number): boolean {
  if (pastEveryRoad(x, z) >= within + 0.01) return false;
  return awayFromRoad(x, z) < within;
}
