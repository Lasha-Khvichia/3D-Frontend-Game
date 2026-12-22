import { isFiniteNumber, isPlainObject, isWholeNumber } from "../../../../save/shapeChecks";
import { BLOCK_TEXELS, LEVEL_UNIT } from "./snowSizes";

/** One block of dug or heaped snow, as the save keeps it. */
export type SavedBlock = {
  readonly column: number;
  readonly row: number;
  /** Gone and piled at every other texel, 16 bits each, in base 64. */
  readonly levels: string;
};

/** Everything dug and heaped, with the clocks its levels are counted from (`PressedSnow`). */
export type SavedSnow = {
  readonly filled: number;
  readonly settled: number;
  readonly blocks: readonly SavedBlock[];
};

/** Texels along a side of a saved block: 5 cm each, a quarter of the memory and still a clean edge. */
const SIDE = BLOCK_TEXELS / 2;
const BYTES = SIDE * SIDE * 4;
/** How long that many bytes are in base 64. */
const LETTERS = Math.ceil(BYTES / 3) * 4;

export const isSavedSnow = (data: unknown): data is SavedSnow =>
  isPlainObject(data) &&
  isFiniteNumber(data.filled) &&
  isFiniteNumber(data.settled) &&
  Array.isArray(data.blocks) &&
  data.blocks.every(isSavedBlock);

const isSavedBlock = (block: unknown): block is SavedBlock =>
  isPlainObject(block) &&
  isWholeNumber(block.column) &&
  isWholeNumber(block.row) &&
  typeof block.levels === "string" &&
  block.levels.length === LETTERS &&
  /^[A-Za-z0-9+/]+=*$/.test(block.levels);

/** Makes a block's levels small enough to save: each number is the mean of four. */
export function packLevels(levels: Uint16Array, filled: number, settled: number): string {
  const clocks = [Math.round(filled / LEVEL_UNIT), Math.round(settled / LEVEL_UNIT)] as const;
  const small = new Uint16Array(SIDE * SIDE * 2);
  for (let at = 0; at < small.length; at += 1) {
    const kind = at & 1;
    const texel = at >> 1;
    const clock = clocks[kind === 0 ? 0 : 1];
    const from = (Math.floor(texel / SIDE) * 2 * BLOCK_TEXELS + (texel % SIDE) * 2) * 2 + kind;
    let sum = 0;
    // A texel nobody touched stands below the clock: it counts as nothing, not as less.
    for (const next of [0, 2, BLOCK_TEXELS * 2, BLOCK_TEXELS * 2 + 2])
      sum += Math.max(clock, levels[from + next]!);
    small[at] = Math.round(sum / 4);
  }
  return btoa(String.fromCharCode(...new Uint8Array(small.buffer)));
}

/** The levels of a whole block again, eased between the saved ones. */
export function unpackLevels(saved: string): Uint16Array {
  const small = new Uint16Array(Uint8Array.from(atob(saved), (at) => at.charCodeAt(0)).buffer);
  const levels = new Uint16Array(BLOCK_TEXELS * BLOCK_TEXELS * 2);
  const inside = (at: number): number => Math.min(SIDE - 1, Math.max(0, at));
  for (let at = 0; at < levels.length; at += 1) {
    const kind = at & 1;
    const texel = at >> 1;
    const x = ((texel % BLOCK_TEXELS) - 0.5) / 2;
    const z = (Math.floor(texel / BLOCK_TEXELS) - 0.5) / 2;
    const [left, top] = [Math.floor(x), Math.floor(z)];
    const read = (column: number, row: number): number =>
      small[(inside(row) * SIDE + inside(column)) * 2 + kind]!;
    const near = read(left, top) * (left + 1 - x) + read(left + 1, top) * (x - left);
    const far = read(left, top + 1) * (left + 1 - x) + read(left + 1, top + 1) * (x - left);
    levels[at] = Math.round(near * (top + 1 - z) + far * (z - top));
  }
  return levels;
}
