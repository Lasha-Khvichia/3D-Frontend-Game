import { buildGroundTile, type GroundTile } from "./buildGroundTile";
import type { LandPlan } from "./shapeGround";

/** A tile's place in the grid of tiles: column, then row. */
export type TilePlace = readonly [number, number];
export type TileRequest = { plan: LandPlan; tiles: readonly TilePlace[] };
export type TileAnswer = { column: number; row: number; tile: GroundTile };

/** The most workers a load uses. More fight the page's own work for the processor. */
const MOST_WORKERS = 4;

/**
 * Builds tiles of ground in parallel workers and hands each one over as it
 * is done. Growing the island is all arithmetic on the plan, and a tile needs
 * nothing from any other, so the work divides cleanly; on this machine four
 * workers build the whole of today's island in a fraction of the time one
 * thread took, and the page keeps drawing meanwhile.
 *
 * Without workers (an old browser, or Node) the tiles are built here instead.
 */
export function buildTilesOffThread(
  plan: LandPlan,
  tiles: readonly TilePlace[],
  take: (column: number, row: number, tile: GroundTile) => void,
): Promise<void> {
  if (typeof Worker === "undefined" || tiles.length === 0) {
    for (const [column, row] of tiles) take(column, row, buildGroundTile(column, row, plan));
    return Promise.resolve();
  }
  const cores = navigator.hardwareConcurrency || 2;
  const count = Math.max(1, Math.min(MOST_WORKERS, cores - 1, tiles.length));
  // Dealt round like cards, so every worker gets near and far tiles alike.
  const shares = Array.from({ length: count }, (_, worker) =>
    tiles.filter((_, index) => index % count === worker),
  );
  return Promise.all(shares.map((share) => buildShare(plan, share, take))).then(() => undefined);
}

function buildShare(
  plan: LandPlan,
  tiles: readonly TilePlace[],
  take: (column: number, row: number, tile: GroundTile) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./groundTile.worker.ts", import.meta.url), {
      type: "module",
    });
    let left = tiles.length;
    worker.onmessage = (event: MessageEvent<TileAnswer>) => {
      const { column, row, tile } = event.data;
      take(column, row, tile);
      left -= 1;
      if (left > 0) return;
      worker.terminate();
      resolve();
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(`A ground tile could not be built: ${event.message}`));
    };
    worker.postMessage({ plan, tiles } satisfies TileRequest);
  });
}
