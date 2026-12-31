import { smoothStep } from "../blend";
import { SETTLEMENTS } from "../houses/settlements";
import { seedFromText } from "../houses/seededRandom";
import { layeredNoise } from "../terrain/layeredNoise";
import { createNoise2D } from "../terrain/noise2d";

/** How closely the trees stand in each kind of forest: the share of the places a tree could stand. */
const DENSITY = { light: 0.13, medium: 0.4, deep: 1 } as const;

/** Metres across which forests and open country take turns. */
const FOREST_ACROSS = 560;
/** The noise's height at which a forest's edge begins, and at which it is whole: about forty metres of ground. */
const EDGE = [0.03, 0.13] as const;
/** Metres across which one kind of forest gives way to another. */
const KIND_ACROSS = 640;
/** Where the kind changes: under the first pair light, between the pairs medium, over the second deep. */
const TO_MEDIUM = [-0.24, -0.12] as const;
const TO_DEEP = [0.12, 0.24] as const;
/** Glades: small open places inside a forest, metres across, and how rare. */
const GLADE_ACROSS = 105;
const GLADE = [0.5, 0.62] as const;
/** Edges wander by this many metres, over this many: noise alone leaves some of them ruled straight. */
const WANDER = 34;
const WANDER_ACROSS = 130;
/** Metres past a settlement's own ground with no forest at all, and where it is whole again: room for fields. */
const OPEN_ROUND_HOMES = [30, 95] as const;

/** The shares are worked out on squares this wide and read between them. */
const CELL = 8;
/** Squares along a side of the blocks they are kept in, each worked out the first time anything asks. */
const BLOCK = 32;

// Of 260 seeds, the one that spreads all three kinds over every part of today's
// island, a deep forest 150 m from the village among them, and leaves 56% open.
const forest = createNoise2D(seedFromText("forests225"));
const kinds = createNoise2D(seedFromText("forest-kinds225"));
const glades = createNoise2D(seedFromText("forest-glades"));
const wander = createNoise2D(seedFromText("forest-edges"));
const blocks = new Map<number, Float32Array>();

/**
 * How closely trees stand at a place: 0 on open grass, about 0.13 in a light
 * wood, 0.4 in a medium one and 1 in the heart of a deep forest (`DENSITY`).
 *
 * A function of the place alone, over any world, so everything that should
 * know a forest agrees with no word between them: the trees, the ground's
 * colour, the grass, the map and the picture of the land from above. It knows
 * nothing of water, cliffs or roads; whoever plants asks for those.
 *
 * Read between corners eight metres apart, and kept, because the grass asks
 * it for two hundred thousand blades.
 */
export function woodShareAt(x: number, z: number): number {
  const gx = x / CELL;
  const gz = z / CELL;
  const column = Math.floor(gx);
  const row = Math.floor(gz);
  const fx = gx - column;
  const fz = gz - row;
  const blockColumn = Math.floor(column / BLOCK);
  const blockRow = Math.floor(row / BLOCK);
  const corners = blockAt(blockColumn, blockRow);
  const at = (row - blockRow * BLOCK) * (BLOCK + 1) + column - blockColumn * BLOCK;
  const low = corners[at]! + (corners[at + 1]! - corners[at]!) * fx;
  const above = at + BLOCK + 1;
  const high = corners[above]! + (corners[above + 1]! - corners[above]!) * fx;
  return low + (high - low) * fz;
}

/** A block's corners, its far edges included, so no reading needs two blocks. */
function blockAt(blockColumn: number, blockRow: number): Float32Array {
  const key = (blockRow + 2048) * 4096 + blockColumn + 2048;
  const kept = blocks.get(key);
  if (kept) return kept;
  const corners = new Float32Array((BLOCK + 1) ** 2);
  for (let row = 0; row <= BLOCK; row += 1) {
    for (let column = 0; column <= BLOCK; column += 1) {
      const x = (blockColumn * BLOCK + column) * CELL;
      const z = (blockRow * BLOCK + row) * CELL;
      corners[row * (BLOCK + 1) + column] = measureShare(x, z);
    }
  }
  blocks.set(key, corners);
  return corners;
}

function measureShare(atX: number, atZ: number): number {
  const homes = awayFromHomes(atX, atZ);
  if (homes === 0) return 0;
  const [alongX, alongZ] = [atX / WANDER_ACROSS, atZ / WANDER_ACROSS];
  const x = atX + WANDER * wander(alongX, alongZ);
  const z = atZ + WANDER * wander(alongX + 31.7, alongZ - 17.3);
  const wooded = smoothStep(
    EDGE[0],
    EDGE[1],
    layeredNoise(forest, x / FOREST_ACROSS, z / FOREST_ACROSS, 3, 0.45),
  );
  if (wooded === 0) return 0;
  const kind = layeredNoise(kinds, x / KIND_ACROSS, z / KIND_ACROSS, 2, 0.4);
  const { light, medium, deep } = DENSITY;
  const closeness =
    light +
    (medium - light) * smoothStep(TO_MEDIUM[0], TO_MEDIUM[1], kind) +
    (deep - medium) * smoothStep(TO_DEEP[0], TO_DEEP[1], kind);
  const glade = smoothStep(GLADE[0], GLADE[1], glades(x / GLADE_ACROSS, z / GLADE_ACROSS));
  return wooded * closeness * (1 - glade) * homes;
}

function awayFromHomes(x: number, z: number): number {
  let share = 1;
  for (const { centreX, centreZ, clearance } of SETTLEMENTS) {
    const past = Math.hypot(x - centreX, z - centreZ) - clearance;
    share *= smoothStep(OPEN_ROUND_HOMES[0], OPEN_ROUND_HOMES[1], past);
  }
  return share;
}
