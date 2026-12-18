import { createSeededRandom, seedFromText } from "../houses/seededRandom";
import { coarseFooting } from "../terrain/coarseFooting";
import type { CoarseGround } from "../terrain/coarseGround";
import type { Terrain } from "../terrain/Terrain";
import { GRID_SPACING } from "../terrain/terrainConstants";
import { APART, boarDens, isWild, SPREAD, type Den } from "./boarDens";

/**
 * Tries thrown at each square kilometre of the world. Today's island has
 * 2.6 dens to the square kilometre of wild land; this many tries, less those
 * that land within 280 m of a den already there, leave about as many.
 */
const TRIES_PER_KM2 = 4.5;

let wild: Promise<readonly Den[]> | null = null;

/**
 * The dens on a bigger world's land past today's island, by the same rules
 * as the island's (`isWild`); none on today's island.
 *
 * Worked out once, over the whole world, as soon as its coarse ground has
 * grown: the map marks every den, and growing every tile to find them would
 * freeze the page. Seeded, so the dens are in the same places on every load.
 */
export function wildDens(terrain: Terrain): Promise<readonly Den[]> {
  wild ??= terrain.grid.plan.painted
    ? terrain.grid.coarse.then((coarse) => scatterWildDens(terrain, coarse))
    : Promise.resolve([]);
  return wild;
}

function scatterWildDens(terrain: Terrain, coarse: CoarseGround): Den[] {
  const ground = coarseFooting(terrain, coarse);
  const { originX, originZ, columns, rows } = terrain.grid.extent;
  const [width, depth] = [(columns - 1) * GRID_SPACING, (rows - 1) * GRID_SPACING];
  const tries = Math.round(((width * depth) / 1e6) * TRIES_PER_KM2);
  const random = createSeededRandom(seedFromText("wild-dens"));
  const dens = [...boarDens(terrain)];
  const found: Den[] = [];
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const x = originX + random() * width;
    const z = originZ + random() * depth;
    const boars = 2 + Math.floor(random() * 3);
    // Today's island throws its own.
    if (Math.max(Math.abs(x), Math.abs(z)) < SPREAD) continue;
    if (!isWild(ground, x, z)) continue;
    if (dens.some((den) => Math.hypot(den.x - x, den.z - z) < APART)) continue;
    const den = { id: `wild-${found.length}`, x, z, boars };
    dens.push(den);
    found.push(den);
  }
  return found;
}
