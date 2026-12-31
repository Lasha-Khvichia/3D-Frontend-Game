import { woodShareAt } from "./woodShare";

/** Metres along a side of the square one tree has to itself: 370 trees to the hectare where every square has one. */
export const TREE_CELL = 5.2;
/** Bushes have a finer net of their own, laid over the trees'. */
export const BUSH_CELL = 4.1;
/** How far from the middle of its square a trunk may stand, as a share of the square: neighbours stay 1.9 m apart. */
const LOOSE = 0.64;

/** A place where a tree may stand, before anybody asks about the ground. */
export type TreeSpot = { x: number; z: number; share: number };

/**
 * A number from 0 to 1 that is always the same for this square and this
 * question. Hashed, not drawn from a stream, so any piece of a forest can be
 * planted first and it is the same forest.
 */
export function dice(column: number, row: number, question: number): number {
  let hash =
    Math.imul(column, 0x27d4eb2d) ^ Math.imul(row, 0x165667b1) ^ Math.imul(question, 0x9e3779b1);
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** Whether this square of the net has a tree, and where in it. Fills `spot` if it has. */
export function treeSpot(column: number, row: number, spot: TreeSpot): boolean {
  spot.x = (column + 0.5 + (dice(column, row, 1) - 0.5) * LOOSE) * TREE_CELL;
  spot.z = (row + 0.5 + (dice(column, row, 2) - 0.5) * LOOSE) * TREE_CELL;
  spot.share = woodShareAt(spot.x, spot.z);
  return dice(column, row, 3) < spot.share;
}

const near = { x: 0, z: 0, share: 0 };

/**
 * Whether a tree of the forests may stand within so many metres. It does not
 * ask the ground, so now and then it says yes for a tree that a road or a
 * stream kept away; for keeping a stone off the trees that is no matter.
 */
export function treeMayStandNear(x: number, z: number, within: number): boolean {
  const from = Math.floor((x - within) / TREE_CELL);
  const to = Math.floor((x + within) / TREE_CELL);
  const lastRow = Math.floor((z + within) / TREE_CELL);
  for (let row = Math.floor((z - within) / TREE_CELL); row <= lastRow; row += 1) {
    for (let column = from; column <= to; column += 1) {
      if (!treeSpot(column, row, near)) continue;
      if (Math.hypot(near.x - x, near.z - z) < within) return true;
    }
  }
  return false;
}
