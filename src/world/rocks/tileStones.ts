import { between, createSeededRandom, seedFromText } from "../houses/seededRandom";
import { TILE_SAMPLES } from "../terrain/buildGroundTile";
import type { Ground } from "../terrain/Ground";
import type { GridExtent } from "../terrain/gridExtent";
import { GRID_SPACING } from "../terrain/terrainConstants";
import { treeMayStandNear } from "../forest/forestCells";
import { SCATTER_HALF } from "./boulderLayout";
import { ROCK_GAP, roomForRock, TREE_GAP } from "./roomForRock";
import { growRock, ROCK_REACH, type RockShape } from "./rockShape";

/** Metres along each side of a tile of ground. */
export const TILE_METRES = TILE_SAMPLES * GRID_SPACING;
/**
 * Throws at one tile: what today's island throws at the same area (1,139 to
 * lay its 420 stones over its 2.5 km square). The same ground then holds as
 * many stones to the square kilometre, about 150 where nothing is in the way.
 */
const ATTEMPTS = 48;
/** Tries made in one step: beside the roads a tile takes over a millisecond in all. */
const TRIES_A_STEP = 16;
/**
 * Metres kept clear inside each tile's edges: two stones either side of an
 * edge then always have room between them, so no tile waits on its
 * neighbour's stones and the order tiles are done in changes nothing.
 */
const EDGE = ROCK_REACH[1] + ROCK_GAP / 2;
/** Today's island lays its own stones inside its square; these keep the same room from them. */
const PAST_ISLAND = SCATTER_HALF + 2 * EDGE;

/**
 * The loose stones on one tile of a bigger world, past today's island.
 *
 * Seeded by the tile, so the tile always gives the same stones and nothing
 * about them is saved; kept by the same rules as the island's
 * (`roomForRock`). Each stone is grown up from the ground under its middle,
 * so the tile, and the samples just past its edges, must be grown first.
 * Pauses every 16 tries; run it to the end and it gives the tile's stones.
 */
export function* scatterTileStones(
  column: number,
  row: number,
  extent: GridExtent,
  ground: Ground,
): Generator<void, RockShape[], void> {
  const random = createSeededRandom(seedFromText(`stones-${column}-${row}`));
  const west = extent.originX + column * TILE_METRES;
  const south = extent.originZ + row * TILE_METRES;
  const placed: RockShape[] = [];
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    if (attempt > 0 && attempt % TRIES_A_STEP === 0) yield;
    const x = between(random, west + EDGE, west + TILE_METRES - EDGE);
    const z = between(random, south + EDGE, south + TILE_METRES - EDGE);
    if (Math.max(Math.abs(x), Math.abs(z)) < PAST_ISLAND) continue;
    const name = `stone-${column}-${row}-${placed.length}`;
    const stone = growRock(name, x, z, ground.heightAt(x, z));
    // The forests stand here already. Only today's island was strewn before they were planted.
    if (treeMayStandNear(x, z, stone.reach + TREE_GAP)) continue;
    if (roomForRock(stone, placed, ground)) placed.push(stone);
  }
  return placed;
}
