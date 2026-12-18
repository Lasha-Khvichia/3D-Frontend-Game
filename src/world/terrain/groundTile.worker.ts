import { buildGroundTile } from "./buildGroundTile";
import { growCoarseRows } from "./coarseGround";
import type { LandPlan } from "./shapeGround";
import type { TileAnswer, TileJob } from "./TileWorkers";

type WorkerScope = {
  onmessage: ((event: MessageEvent<TileJob>) => void) | null;
  postMessage(message: TileAnswer, transfer: Transferable[]): void;
};

// Ground grown from the land's plan, off the thread that draws frames: whole
// tiles, or rows of the coarse ground. The plan comes once, first.
const scope = self as unknown as WorkerScope;
let plan: LandPlan | null = null;
scope.onmessage = (event) => {
  const job = event.data;
  if (job.kind === "plan") {
    plan = job.plan;
    return;
  }
  if (!plan) return;
  if (job.kind === "coarse") {
    const heights = growCoarseRows(plan, job.fromRow, job.toRow);
    scope.postMessage({ kind: "coarse", fromRow: job.fromRow, heights }, [heights.buffer]);
    return;
  }
  const tile = buildGroundTile(job.column, job.row, plan);
  const buffers = tile.rivers ? [tile.heights.buffer, tile.rivers.buffer] : [tile.heights.buffer];
  scope.postMessage({ kind: "tile", column: job.column, row: job.row, tile }, buffers);
};
