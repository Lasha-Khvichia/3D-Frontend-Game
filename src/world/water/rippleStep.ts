/** Cells a side of the pool of moving water, and metres a cell: 24 m round the player. */
export const POOL_CELLS = 160;
export const POOL_CELL_METRES = 0.15;
/** Metres a second a ripple travels. */
const RIPPLE_SPEED = 1.9;
/** Share of a ripple's speed left after each step: a ring is gone in about three seconds. */
const LEFT_PER_STEP = 0.985;
/** Share of the foam left after each step: a trail fades in about two seconds. */
const FOAM_LEFT_PER_STEP = 0.975;
/** Cells at the rim where ripples are soaked up, so none bounces off the edge of the pool. */
const SOAK_CELLS = 14;

export type Pool = {
  /** Metres each cell's water stands over still water, and metres a step it is rising. */
  readonly height: Float32Array;
  readonly rising: Float32Array;
  readonly foam: Float32Array;
  /** 1 where there is water, 0 where the bank or a rock stands. */
  readonly wet: Uint8Array;
};

export function createPool(): Pool {
  const cells = POOL_CELLS * POOL_CELLS;
  return {
    height: new Float32Array(cells),
    rising: new Float32Array(cells),
    foam: new Float32Array(cells),
    wet: new Uint8Array(cells).fill(1),
  };
}

/** How much of a ripple is left in a row or column this near the rim. */
const RIM = Float32Array.from({ length: POOL_CELLS }, (_, i) => {
  const inside = Math.min(i, POOL_CELLS - 1 - i);
  return inside >= SOAK_CELLS ? 1 : 0.8 + 0.2 * (inside / SOAK_CELLS);
});

/**
 * One step of the wave equation: each cell is pulled towards the mean of its
 * neighbours, and that pull travelling outwards is a ripple. A dry neighbour
 * counts as level with the cell, which is what makes a ripple bounce back off
 * a bank. Answers the highest any cell stands, or 0 once all is still.
 */
export function stepPool(pool: Pool, seconds: number): number {
  const { height, rising, foam, wet } = pool;
  const pull = ((RIPPLE_SPEED * seconds) / POOL_CELL_METRES) ** 2;
  const last = POOL_CELLS - 1;
  for (let row = 1; row < last; row += 1) {
    const rim = RIM[row]! * LEFT_PER_STEP;
    for (let column = 1; column < last; column += 1) {
      const at = row * POOL_CELLS + column;
      if (wet[at] === 0) continue;
      const here = height[at]!;
      const around =
        (wet[at - 1] ? height[at - 1]! : here) +
        (wet[at + 1] ? height[at + 1]! : here) +
        (wet[at - POOL_CELLS] ? height[at - POOL_CELLS]! : here) +
        (wet[at + POOL_CELLS] ? height[at + POOL_CELLS]! : here);
      rising[at] = (rising[at]! + (around - 4 * here) * pull) * rim * RIM[column]!;
    }
  }
  let highest = 0;
  for (let at = 0; at < height.length; at += 1) {
    const risen = height[at]! + rising[at]!;
    // A slow pull back to level: pushed-down water would otherwise stay down.
    height[at] = risen * 0.996;
    foam[at]! *= FOAM_LEFT_PER_STEP;
    const stands = Math.max(Math.abs(risen), foam[at]! * 0.1);
    if (stands > highest) highest = stands;
  }
  return highest;
}

/** Slides everything in the pool by whole cells; what comes in at the edge is still water. */
export function slidePool(pool: Pool, overColumns: number, overRows: number): void {
  for (const cells of [pool.height, pool.rising, pool.foam]) slide(cells, overColumns, overRows, 0);
  slide(pool.wet, overColumns, overRows, 1);
}

function slide(
  cells: Float32Array | Uint8Array,
  overColumns: number,
  overRows: number,
  fresh: number,
): void {
  if (Math.abs(overColumns) >= POOL_CELLS || Math.abs(overRows) >= POOL_CELLS) {
    cells.fill(fresh);
    return;
  }
  const rows = Array.from({ length: POOL_CELLS }, (_, i) =>
    overRows >= 0 ? i : POOL_CELLS - 1 - i,
  );
  for (const row of rows) {
    const to = row * POOL_CELLS;
    const from = row + overRows;
    if (from < 0 || from >= POOL_CELLS) {
      cells.fill(fresh, to, to + POOL_CELLS);
      continue;
    }
    const start = from * POOL_CELLS + Math.max(0, overColumns);
    const count = POOL_CELLS - Math.abs(overColumns);
    const put = to + Math.max(0, -overColumns);
    cells.copyWithin(put, start, start + count);
    if (overColumns > 0) cells.fill(fresh, to + count, to + POOL_CELLS);
    else if (overColumns < 0) cells.fill(fresh, to, put);
  }
}
