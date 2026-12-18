import type { Den } from "../creatures/boarDens";
import type { CoarseGround } from "../terrain/coarseGround";
import type { Terrain } from "../terrain/Terrain";
import { drawMapRoads } from "./drawMapRoads";
import { drawMapDens } from "./drawMapDens";
import { drawMapSymbols } from "./drawMapSymbols";
import { mapFrameOf, MAP_PIXELS } from "./mapFrame";
import { mapLabels, type MapLabel } from "./mapLabels";
import { paintMapGround } from "./paintMapGround";

/** The world map as the UI shows it: the painted picture, and the names to write over it. */
export type WorldMapPicture = {
  readonly canvas: HTMLCanvasElement;
  readonly labels: readonly MapLabel[];
  /** The world position at the middle of the picture. */
  readonly centreX: number;
  readonly centreZ: number;
  /** Metres from the middle to each edge of the picture. */
  readonly halfExtent: number;
};

let painted: WorldMapPicture | null = null;

/**
 * Paints the world map, once, the first time it is asked for. The island
 * never changes shape, so there is nothing to repaint; and painting four
 * million pixels at startup would slow every load for a map few loads open.
 * `coarse` is the grid's coarse ground, which a bigger world's map reads;
 * `dens` is every boar den, the wild ones included.
 */
export function paintWorldMap(
  terrain: Terrain,
  coarse: CoarseGround,
  dens: readonly Den[],
): WorldMapPicture {
  if (painted) return painted;
  const canvas = document.createElement("canvas");
  canvas.width = MAP_PIXELS;
  canvas.height = MAP_PIXELS;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("the browser gave no 2D canvas for the world map");
  const frame = mapFrameOf(terrain.grid.extent);
  paintMapGround(context, terrain, frame, coarse);
  // Under the houses and trees: a road runs past them, not over them.
  drawMapRoads(context, frame);
  drawMapSymbols(context, frame, terrain.rivers.bridges);
  drawMapDens(context, frame, dens);
  const { centreX, centreZ, halfExtent } = frame;
  painted = {
    canvas,
    labels: mapLabels(terrain.grid.plan.painted !== null),
    centreX,
    centreZ,
    halfExtent,
  };
  return painted;
}
