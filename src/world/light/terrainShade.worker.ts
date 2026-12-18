import { cropShade, sweepShade, type ShadeHeights, type ShadeWindow } from "./terrainShade";

/**
 * First the world's heights, once; then a light direction and the window to
 * send back, whenever the light has turned or the player has walked on.
 */
export type ShadeRequest =
  | { readonly kind: "heights"; readonly grid: ShadeHeights }
  | {
      readonly kind: "light";
      readonly toward: readonly number[];
      readonly window: ShadeWindow;
    };

/** The shade in the window asked for, for the direction asked for. */
export type ShadeReply = {
  readonly toward: readonly number[];
  readonly window: ShadeWindow;
  readonly shade: Float32Array;
};

type WorkerScope = {
  onmessage: ((event: MessageEvent<ShadeRequest>) => void) | null;
  postMessage(message: ShadeReply, transfer: Transferable[]): void;
};

// A few milliseconds of arithmetic every couple of seconds, kept off the thread that draws.
const scope = self as unknown as WorkerScope;
let grid: ShadeHeights | null = null;
/** The whole world's shade, kept between requests rather than made each time. */
let whole = new Float32Array(0);
scope.onmessage = (event) => {
  const request = event.data;
  if (request.kind === "heights") {
    grid = request.grid;
    return;
  }
  if (!grid) return;
  if (whole.length !== grid.heights.length) whole = new Float32Array(grid.heights.length);
  sweepShade(grid, request.toward, whole);
  const { window } = request;
  const shade = new Float32Array(window.size * window.size);
  cropShade(grid, whole, window, shade);
  scope.postMessage({ toward: request.toward, window, shade }, [shade.buffer]);
};
