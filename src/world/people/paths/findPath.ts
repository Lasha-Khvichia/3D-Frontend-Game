import { CostQueue } from "../../roads/costQueue";
import type { WalkGrid } from "./walkGrid";

export type Step = { readonly x: number; readonly z: number };

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * The way from one place to another on a settlement's grid, as the few corners a
 * person would turn at, the end included. Null when there is no way.
 *
 * A search over the squares (A*) gives a staircase; each corner is then dropped
 * if the straight walk past it touches nothing.
 */
export function findPath(grid: WalkGrid, from: Step, to: Step): Step[] | null {
  const start = grid.nearestFree(from.x, from.z);
  const goal = grid.nearestFree(to.x, to.z);
  if (start < 0 || goal < 0) return null;
  const { columns, price } = grid;
  const spent = new Float32Array(price.length).fill(Infinity);
  const cameFrom = new Int32Array(price.length).fill(-1);
  const goalColumn = goal % columns;
  const goalRow = Math.floor(goal / columns);
  const left = (square: number): number =>
    Math.hypot((square % columns) - goalColumn, Math.floor(square / columns) - goalRow);
  const queue = new CostQueue();
  spent[start] = 0;
  queue.push(start, left(start));
  while (!queue.isEmpty) {
    const here = queue.take();
    if (here === goal) return corners(grid, trace(cameFrom, goal), from, to);
    const column = here % columns;
    for (const [dx, dz] of STEPS) {
      if (column + dx < 0 || column + dx >= columns) continue;
      const next = here + dx + dz * columns;
      const cost = price[next] ?? 0;
      if (cost <= 0) continue;
      // Not between two corners that touch.
      if (dx !== 0 && dz !== 0 && (price[here + dx]! <= 0 || price[here + dz * columns]! <= 0))
        continue;
      const total = spent[here]! + cost * Math.hypot(dx, dz);
      if (total >= spent[next]!) continue;
      spent[next] = total;
      cameFrom[next] = here;
      queue.push(next, total + left(next));
    }
  }
  return null;
}

function trace(cameFrom: Int32Array, goal: number): number[] {
  const squares: number[] = [];
  for (let square = goal; square >= 0; square = cameFrom[square]!) squares.push(square);
  return squares.reverse();
}

function corners(grid: WalkGrid, squares: number[], from: Step, to: Step): Step[] {
  const points = squares.map((square) => grid.middleOf(square));
  const path: Step[] = [];
  let here: Step = from;
  let index = 0;
  while (index < points.length - 1) {
    // As far along as can be seen from here, but no further than a few metres past the next square.
    let next = index + 1;
    for (let further = points.length - 1; further > next; further -= 1) {
      const point = points[further]!;
      if (grid.isOpen(here.x, here.z, point.x, point.z)) {
        next = further;
        break;
      }
    }
    here = points[next]!;
    index = next;
    path.push(here);
  }
  path.pop();
  path.push({ x: to.x, z: to.z });
  return path;
}
