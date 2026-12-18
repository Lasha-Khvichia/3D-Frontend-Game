import type { Terrain } from "../terrain/Terrain";
import { GRID_SPACING, SEA_LEVEL } from "../terrain/terrainConstants";

/** Hills drawn steeper than they are, as mapmakers do, so gentle ground still reads. */
const RELIEF = 2.5;
/** Light from the north-west and above, the mapmaker's convention. */
const LIGHT = [-0.45, 0.75, 0.48] as const;

/** What the map is painted from: three fields, one value per field sample. */
export type MapFields = {
  readonly river: Float32Array;
  readonly shade: Float32Array;
  readonly steepness: Float32Array;
  readonly columns: number;
  readonly rows: number;
  /** Height samples from one field sample to the next. */
  readonly stride: number;
};

/**
 * Height samples between field samples for a map at this scale: every one
 * on today's island, every second on a map of a whole bigger world, where a
 * pixel is several metres and a field at 4 m would hold four times the
 * samples the picture can show.
 */
export function mapFieldStride(metresPerPixel: number): number {
  return Math.max(1, Math.round(metresPerPixel / GRID_SPACING));
}

/**
 * What the map needs from every `stride`-th height sample: whether a river
 * stands there, how lit the slope is, and how steep. Worked out once per
 * sample and blended between for each pixel, because each needs neighbours.
 * A river anywhere in a sample's square counts, so a narrow one between two
 * samples is still drawn.
 */
export function sampleMapFields(terrain: Terrain, stride: number): MapFields {
  const { grid } = terrain;
  const columns = Math.floor((grid.columns - 1) / stride) + 1;
  const rows = Math.floor((grid.rows - 1) / stride) + 1;
  const river = new Float32Array(columns * rows);
  const shade = new Float32Array(columns * rows);
  const steepness = new Float32Array(columns * rows);
  const isRiver = (column: number, row: number): boolean => {
    const water = grid.riverAt(column, row);
    return water > grid.sample(column, row) + 0.05 && water > SEA_LEVEL + 0.3;
  };
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const at = row * columns + column;
      const c = column * stride;
      const r = row * stride;
      let wet = false;
      for (let down = 0; down < stride && !wet; down += 1)
        for (let across = 0; across < stride && !wet; across += 1)
          wet = isRiver(c + across, r + down);
      river[at] = wet ? 1 : 0;
      const span = 2 * stride * GRID_SPACING;
      const riseX = (grid.sample(c + stride, r) - grid.sample(c - stride, r)) / span;
      const riseZ = (grid.sample(c, r + stride) - grid.sample(c, r - stride)) / span;
      steepness[at] = Math.hypot(riseX, riseZ);
      const length = Math.hypot(riseX * RELIEF, 1, riseZ * RELIEF);
      shade[at] =
        (-riseX * RELIEF * LIGHT[0] + LIGHT[1] - riseZ * RELIEF * LIGHT[2]) / length - LIGHT[1];
    }
  }
  return { river, shade, steepness, columns, rows, stride };
}

/** A field read between its samples, straight-line in both directions. */
export function blendField(
  field: Float32Array,
  columns: number,
  rows: number,
  gx: number,
  gz: number,
): number {
  const c = Math.min(columns - 2, Math.max(0, Math.floor(gx)));
  const r = Math.min(rows - 2, Math.max(0, Math.floor(gz)));
  const fx = gx - c;
  const fz = gz - r;
  const at = r * columns + c;
  const low = field[at]! + (field[at + 1]! - field[at]!) * fx;
  const high = field[at + columns]! + (field[at + columns + 1]! - field[at + columns]!) * fx;
  return low + (high - low) * fz;
}
