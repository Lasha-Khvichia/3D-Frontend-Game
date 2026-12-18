import { buildGroundTile } from "./buildGroundTile";
import type { TileAnswer, TileRequest } from "./buildTilesOffThread";

type WorkerScope = {
  onmessage: ((event: MessageEvent<TileRequest>) => void) | null;
  postMessage(message: TileAnswer, transfer: Transferable[]): void;
};

// Tiles of ground grown from the land's plan, off the thread that draws frames.
const scope = self as unknown as WorkerScope;
scope.onmessage = (event) => {
  const { plan, tiles } = event.data;
  for (const [column, row] of tiles) {
    const tile = buildGroundTile(column, row, plan);
    const buffers = tile.rivers ? [tile.heights.buffer, tile.rivers.buffer] : [tile.heights.buffer];
    scope.postMessage({ column, row, tile }, buffers);
  }
};
