import { smoothStep } from "../blend";
import { seedFromText } from "../houses/seededRandom";
import type { Ground } from "../terrain/Ground";
import { createNoise2D } from "../terrain/noise2d";
import { SEA_LEVEL } from "../terrain/terrainConstants";
import { BUSH_CELL, dice, TREE_CELL, treeSpot, type TreeSpot } from "./forestCells";
import { SHAPE_NUMBER } from "./forestShapes";
import type { RoomForTree } from "./roomForTree";
import { villageTrees } from "./villageTrees";
import { woodShareAt } from "./woodShare";

/** One tree of the forests: where it stands, and which shape it is a copy of. */
export type ForestTree = {
  readonly x: number;
  /** Set again from the fine ground when the tree is first drawn near, on a world planted from the coarse. */
  y: number;
  readonly z: number;
  readonly turn: number;
  readonly size: number;
  /** Its place in `FOREST_SHAPES`. */
  readonly shape: number;
  /** Its own shade: what its leaves' colour is multiplied by. */
  readonly tint: readonly [number, number, number];
};

/** Metres across which spruce woods and broadleaf woods take turns. */
const KIND_ACROSS = 330;
const spruces = createNoise2D(seedFromText("forest-spruces"));
/** Willows stand within this many metres over a river. */
const RIVERSIDE = 3.2;
/** Share of a closed forest's trees that are young ones, waiting for light. */
const YOUNG = 0.24;
/** Bushes grow where trees let in some light; share of the bushes' squares that have one. */
const BUSHES = 0.4;

const spot: TreeSpot = { x: 0, z: 0, share: 0 };

/**
 * Every tree and bush on one square plot, the same ones whenever it is asked.
 * `column` and `row` count plots of `metres` from the world's middle.
 */
export function plantPlot(
  column: number,
  row: number,
  metres: number,
  ground: Ground,
  room: RoomForTree,
): ForestTree[] {
  // The village's trees were there first: they ask nobody for room.
  const trees: ForestTree[] = villageTrees()
    .filter((tree) => within(tree, column, row, metres))
    .map((tree) => ({ ...tree, y: ground.heightAt(tree.x, tree.z) }));
  if (!isWooded(column, row, metres)) return trees;
  eachCell(column, row, metres, TREE_CELL, (c, r) => {
    if (!treeSpot(c, r, spot) || !within(spot, column, row, metres)) return;
    const { x, z, share } = spot;
    if (!room.at(x, z, dice(c, r, 4))) return;
    const y = ground.heightAt(x, z);
    const shape = chooseShape(c, r, x, z, y, ground, share);
    const young = dice(c, r, 6) < YOUNG * smoothStep(0.2, 0.7, share);
    const size = young ? 0.34 + 0.3 * dice(c, r, 7) : 0.74 + 0.36 * dice(c, r, 7) ** 0.8;
    trees.push({ x, y, z, shape, size, turn: dice(c, r, 8) * Math.PI * 2, tint: tintOf(c, r) });
  });
  eachCell(column, row, metres, BUSH_CELL, (c, r) => {
    spot.x = (c + dice(c, r, 21)) * BUSH_CELL;
    spot.z = (r + dice(c, r, 22)) * BUSH_CELL;
    if (!within(spot, column, row, metres)) return;
    const { x, z } = spot;
    if (dice(c, r, 23) > BUSHES * smoothStep(0.12, 0.45, woodShareAt(x, z))) return;
    if (!room.at(x, z, dice(c, r, 24))) return;
    const size = 0.45 + 0.7 * dice(c, r, 25);
    const turn = dice(c, r, 26) * Math.PI * 2;
    trees.push({ x, y: ground.heightAt(x, z), z, shape: HAZEL, size, turn, tint: tintOf(c, -r) });
  });
  return trees;
}

const HAZEL = SHAPE_NUMBER["hazel"]!;

/** Whether any wood comes near a plot: most plots are open grass, and are done with here. */
function isWooded(column: number, row: number, metres: number): boolean {
  for (let down = 0; down <= 4; down += 1)
    for (let across = 0; across <= 4; across += 1)
      if (woodShareAt((column + across / 4) * metres, (row + down / 4) * metres) > 0) return true;
  return false;
}

function eachCell(
  column: number,
  row: number,
  metres: number,
  cell: number,
  use: (column: number, row: number) => void,
): void {
  const [fromColumn, fromRow] = [
    Math.floor((column * metres) / cell),
    Math.floor((row * metres) / cell),
  ];
  const lastColumn = Math.floor(((column + 1) * metres) / cell);
  const lastRow = Math.floor(((row + 1) * metres) / cell);
  for (let r = fromRow; r <= lastRow; r += 1)
    for (let c = fromColumn; c <= lastColumn; c += 1) use(c, r);
}

/** A square of the net on a plot's edge belongs to the plot its tree stands on. */
function within(
  { x, z }: Readonly<{ x: number; z: number }>,
  column: number,
  row: number,
  metres: number,
): boolean {
  return Math.floor(x / metres) === column && Math.floor(z / metres) === row;
}

/** What grows here: willows by the rivers, spruce in its own country and up the hills, oak and birch elsewhere. */
function chooseShape(
  c: number,
  r: number,
  x: number,
  z: number,
  height: number,
  ground: Ground,
  share: number,
): number {
  const kind = dice(c, r, 5);
  const which = dice(c, r, 9);
  const water = ground.waterSurfaceAt(x, z);
  if (water > SEA_LEVEL + 0.1 && height - water < RIVERSIDE && kind < 0.6)
    return SHAPE_NUMBER["willow"]!;
  const country = spruces(x / KIND_ACROSS, z / KIND_ACROSS) + smoothStep(22, 50, height) * 0.7;
  const spruce = 0.06 + 0.86 * smoothStep(-0.02, 0.3, country);
  if (kind < spruce) return SHAPE_NUMBER[which < 0.55 ? "spruce-old" : "spruce-full"]!;
  // Birch is first onto open ground, and is shaded out by oaks later.
  const birch = 0.55 - 0.4 * smoothStep(0.1, 0.8, share);
  if ((kind - spruce) / (1 - spruce) < birch)
    return SHAPE_NUMBER[which < 0.55 ? "birch-tall" : "birch-slim"]!;
  return SHAPE_NUMBER[which < 0.6 ? "oak-tall" : "oak-wide"]!;
}

/** Lighter or darker than its neighbours, and a little yellower or bluer. */
function tintOf(c: number, r: number): [number, number, number] {
  const light = 0.8 + 0.36 * dice(c, r, 11);
  const warm = (dice(c, r, 12) - 0.5) * 0.24;
  return [light * (1 + warm), light * (1 + warm * 0.25), light * (1 - warm)];
}
