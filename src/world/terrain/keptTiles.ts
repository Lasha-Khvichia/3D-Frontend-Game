import { SETTLEMENTS } from "../houses/settlements";
import { TILE_SAMPLES } from "./buildGroundTile";
import type { LandPlan } from "./shapeGround";
import { GRID_SPACING } from "./terrainConstants";

/** Metres a tile spans. */
const TILE_METRES = TILE_SAMPLES * GRID_SPACING;
/**
 * Metres of country kept past the box round every settlement's level ground.
 * What is built once at the start reads within it: the roads' survey reaches
 * 1,200 m past that box, and the stones and the boar dens are scattered within
 * 1,250 m of the middle of today's island.
 */
const HOME_MARGIN = 1280;

/**
 * The tiles grown before anything is built, one byte each, 1 if kept: the
 * settlements' country, and every tile a river's channel or valley reaches
 * into. The rest wait until the player comes near.
 *
 * Holding every river tile is what lets `HeightGrid.riverAt` answer "no
 * river" for a tile not grown yet: a tile that is not kept has no river.
 */
export function keptTiles(plan: LandPlan, tilesAcross: number, tilesDown: number): Uint8Array {
  const { originX, originZ } = plan.extent;
  const kept = new Uint8Array(tilesAcross * tilesDown);
  const keep = (minX: number, maxX: number, minZ: number, maxZ: number): void => {
    const fromColumn = Math.max(0, Math.floor((minX - originX) / TILE_METRES));
    const toColumn = Math.min(tilesAcross - 1, Math.floor((maxX - originX) / TILE_METRES));
    const fromRow = Math.max(0, Math.floor((minZ - originZ) / TILE_METRES));
    const toRow = Math.min(tilesDown - 1, Math.floor((maxZ - originZ) / TILE_METRES));
    for (let row = fromRow; row <= toRow; row += 1) {
      for (let column = fromColumn; column <= toColumn; column += 1) {
        kept[row * tilesAcross + column] = 1;
      }
    }
  };
  const reaches = SETTLEMENTS.map(({ centreX, centreZ, clearance }) => ({
    minX: centreX - clearance,
    maxX: centreX + clearance,
    minZ: centreZ - clearance,
    maxZ: centreZ + clearance,
  }));
  keep(
    Math.min(...reaches.map(({ minX }) => minX)) - HOME_MARGIN,
    Math.max(...reaches.map(({ maxX }) => maxX)) + HOME_MARGIN,
    Math.min(...reaches.map(({ minZ }) => minZ)) - HOME_MARGIN,
    Math.max(...reaches.map(({ maxZ }) => maxZ)) + HOME_MARGIN,
  );
  for (const river of plan.rivers) {
    river.points.forEach((point, index) => {
      // A sample on a tile's edge belongs to the tile past it as well.
      const reach = (river.reach[index] ?? 0) + GRID_SPACING;
      keep(point.x - reach, point.x + reach, point.z - reach, point.z + reach);
    });
  }
  return kept;
}
