import { extentSpan, type GridExtent } from "../terrain/gridExtent";

/** Pixels along each side of the map picture. */
export const MAP_PIXELS = 2048;
/**
 * Metres of open sea round the height grid that the map leaves out, so the
 * land fills the paper: on today's island the picture then reaches 1,400 m
 * from the middle, the whole coast and a margin of sea.
 */
const MAP_TRIM = 136;

/** Where the square map picture lies on the world, and how many metres one pixel is. */
export type MapFrame = {
  readonly centreX: number;
  readonly centreZ: number;
  /** Metres from the middle of the picture to each edge. */
  readonly halfExtent: number;
  readonly metresPerPixel: number;
};

/** The frame that holds a whole world: square, over the middle of its grid. */
export function mapFrameOf(extent: GridExtent): MapFrame {
  const { width, depth } = extentSpan(extent);
  const halfExtent = Math.max(width, depth) / 2 - MAP_TRIM;
  return {
    centreX: extent.originX + width / 2,
    centreZ: extent.originZ + depth / 2,
    halfExtent,
    metresPerPixel: (halfExtent * 2) / MAP_PIXELS,
  };
}

/** A world position as a pixel on the map picture: north up, east to the right. */
export function toMapPixel(frame: MapFrame, x: number, z: number): { px: number; py: number } {
  return {
    px: (x - frame.centreX + frame.halfExtent) / frame.metresPerPixel,
    py: (frame.halfExtent - z + frame.centreZ) / frame.metresPerPixel,
  };
}
