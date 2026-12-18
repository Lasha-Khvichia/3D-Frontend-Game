import type { HeightPng } from "./readHeightPng";

/** A stored value is this many metres a step, counted up from `LOWEST`: 1 cm steps from 100 m down. */
const METRES_PER_STEP = 0.01;
const LOWEST = -100;
/** Times the coast distance is averaged over 3 × 3 pixels: enough to round off a drawn coast's pixel steps. */
const BLURS = 2;
/** Anything further than this is "no distance yet" in the distance transform. Not Infinity: it is subtracted. */
const FAR = 1e20;

/**
 * The large shape of a world, painted as a height map: where its coast is,
 * and how high its ground rises above it. Painted by hand or in a terrain
 * tool; the game adds the beaches, the sea floor and the fine detail.
 *
 * Kept as two fields over the map's pixels: how far inside the painted coast
 * each pixel is, and how high its painted ground stands. Both are plain
 * numbers, so the whole of it travels to the workers that grow the ground.
 */
export type PaintedLand = {
  /** Where the map's first column lies along x, and its first row (its top, north edge) along z. */
  readonly westX: number;
  readonly northZ: number;
  /** Metres from one pixel to the next. */
  readonly cell: number;
  readonly columns: number;
  readonly rows: number;
  /** Metres inside the painted coast, negative out at sea. */
  readonly inside: Float32Array;
  /** Metres the painted ground stands above the sea, zero at sea. */
  readonly rise: Float32Array;
};

/**
 * Turns a height map into painted land. Anything painted above 0 m is land
 * and anything below is sea, whatever its depth: the game makes its own
 * beaches and sea floor, measured from the coast, as it does for today's
 * island. How far each pixel is from that coast is worked out exactly (a
 * distance transform), then softened, so a coast drawn in square pixels
 * comes out as a curve.
 */
export function paintLand(
  map: HeightPng,
  westX: number,
  northZ: number,
  cell: number,
): PaintedLand {
  const { width: columns, height: rows, values } = map;
  const count = columns * rows;
  const land = new Uint8Array(count);
  const rise = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const height = values[index]! * METRES_PER_STEP + LOWEST;
    land[index] = height > 0 ? 1 : 0;
    rise[index] = Math.max(0, height);
  }
  const toSea = squaredDistances(land, 0, columns, rows);
  const toLand = squaredDistances(land, 1, columns, rows);
  const inside = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    // Pixel middles are half a pixel from the coast that runs between them.
    inside[index] =
      (land[index] ? Math.sqrt(toSea[index]!) - 0.5 : 0.5 - Math.sqrt(toLand[index]!)) * cell;
  }
  for (let pass = 0; pass < BLURS; pass += 1) blur(inside, columns, rows);
  return { westX, northZ, cell, columns, rows, inside, rise };
}

/** A painted field at any point, blended between the four pixels round it. */
export function paintedAt(land: PaintedLand, field: Float32Array, x: number, z: number): number {
  const across = Math.min(land.columns - 1, Math.max(0, (x - land.westX) / land.cell));
  const down = Math.min(land.rows - 1, Math.max(0, (land.northZ - z) / land.cell));
  const column = Math.min(land.columns - 2, Math.floor(across));
  const row = Math.min(land.rows - 2, Math.floor(down));
  const alongX = across - column;
  const alongZ = down - row;
  const at = row * land.columns + column;
  const below = at + land.columns;
  const top = field[at]! + (field[at + 1]! - field[at]!) * alongX;
  const bottom = field[below]! + (field[below + 1]! - field[below]!) * alongX;
  return top + (bottom - top) * alongZ;
}

/**
 * Squared distance, in pixels, from every pixel to the nearest one whose
 * mask is `target`: Felzenszwalb and Huttenlocher's exact transform, a pass
 * along every row and then down every column.
 */
function squaredDistances(
  mask: Uint8Array,
  target: number,
  columns: number,
  rows: number,
): Float64Array {
  const distances = new Float64Array(columns * rows);
  for (let index = 0; index < distances.length; index += 1) {
    distances[index] = mask[index] === target ? 0 : FAR;
  }
  const longest = Math.max(columns, rows);
  const line = new Float64Array(longest);
  const out = new Float64Array(longest);
  const parabolas = new Int32Array(longest);
  const bounds = new Float64Array(longest + 1);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1)
      line[column] = distances[row * columns + column]!;
    lowerEnvelope(line, columns, out, parabolas, bounds);
    for (let column = 0; column < columns; column += 1)
      distances[row * columns + column] = out[column]!;
  }
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) line[row] = distances[row * columns + column]!;
    lowerEnvelope(line, rows, out, parabolas, bounds);
    for (let row = 0; row < rows; row += 1) distances[row * columns + column] = out[row]!;
  }
  return distances;
}

/** One line of the transform: the lowest of the parabolas rooted at every sample. */
function lowerEnvelope(
  line: Float64Array,
  length: number,
  out: Float64Array,
  parabolas: Int32Array,
  bounds: Float64Array,
): void {
  const meet = (q: number, p: number): number =>
    (line[q]! + q * q - (line[p]! + p * p)) / (2 * q - 2 * p);
  let last = 0;
  parabolas[0] = 0;
  bounds[0] = -Infinity;
  bounds[1] = Infinity;
  for (let q = 1; q < length; q += 1) {
    let crossing = meet(q, parabolas[last]!);
    while (crossing <= bounds[last]!) {
      last -= 1;
      crossing = meet(q, parabolas[last]!);
    }
    last += 1;
    parabolas[last] = q;
    bounds[last] = crossing;
    bounds[last + 1] = Infinity;
  }
  last = 0;
  for (let q = 0; q < length; q += 1) {
    while (bounds[last + 1]! < q) last += 1;
    const root = parabolas[last]!;
    out[q] = (q - root) * (q - root) + line[root]!;
  }
}

/** A 3 × 3 average, done as a row pass and a column pass, edges repeated. */
function blur(field: Float32Array, columns: number, rows: number): void {
  const copy = field.slice();
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const at = row * columns + column;
      const left = copy[column > 0 ? at - 1 : at]!;
      const right = copy[column < columns - 1 ? at + 1 : at]!;
      field[at] = (left + copy[at]! + right) / 3;
    }
  }
  copy.set(field);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const at = row * columns + column;
      const up = copy[row > 0 ? at - columns : at]!;
      const down = copy[row < rows - 1 ? at + columns : at]!;
      field[at] = (up + copy[at]! + down) / 3;
    }
  }
}
