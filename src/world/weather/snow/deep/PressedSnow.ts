import { packLevels, unpackLevels, type SavedSnow } from "./savedSnow";
import { BLOCK_METRES, BLOCK_TEXELS, LEVEL_UNIT, PRESS_TEXEL } from "./snowSizes";

/** One texel being changed: where it is, metres of snow gone from it, and metres piled on it. */
export type SnowTexel = { x: number; z: number; gone: number; piled: number };

/** 1.6 m square of snow that something has changed. */
export type SnowBlock = {
  readonly column: number;
  readonly row: number;
  /** Two numbers a texel, gone and piled, each counted up from its clock (`PressedSnow`). */
  readonly levels: Uint16Array;
  /** The same memory as the graphics card reads it. */
  readonly bytes: Uint8Array;
  /** How many changes there had been in all when this one was last changed. */
  changedAt: number;
  /** Dug, ploughed or piled deep enough to be worth a place in the save. */
  lasting: boolean;
  /** Its levels as the save writes them, or null once they have changed since. */
  packed: string | null;
};

/** Changes smaller than this are gone. */
const NOTHING = 0.003;
/** What makes a block worth saving: this much gone, or this much piled. */
const LASTING_GONE = 0.3;
const LASTING_PILE = 0.12;
/** The most blocks kept. Past it, plain footprints are forgotten, the oldest first. */
const MOST_BLOCKS = 1600;
/** The most blocks saved, the last changed first: 5 KB each. */
const MOST_SAVED = 300;
/** Metres a clock may count to before every level is brought down again. */
const REWIND_AT = 4;
/** The highest level 16 bits hold: a hole deeper than 28 m would come out as none. */
const HIGHEST = 65535;
const TEXELS = BLOCK_TEXELS * BLOCK_TEXELS;

const lasts = ({ gone, piled }: Pick<SnowTexel, "gone" | "piled">): boolean =>
  gone > LASTING_GONE || piled > LASTING_PILE;

const levelOf = (metres: number): number => Math.min(HIGHEST, Math.round(metres / LEVEL_UNIT));

const keyOf = (column: number, row: number): number => (column + 32768) * 65536 + (row + 32768);

/**
 * Every change made to the snow: footprints, trenches, what a shovel took out
 * and where it was thrown. Kept in blocks, and only where something changed.
 *
 * A texel says how much snow is **gone** from it and how much is **piled** on
 * it. Snow falling adds the same everywhere, so neither changes with it. Both
 * fade: wind and new snow fill a print, and a pile settles. That is a clock
 * for each, in metres, and a texel stores its depth **plus the clock when it
 * was made**: what is left is the stored level less the clock now. Nothing
 * has to be redrawn as it fades, and the graphics card may blend between
 * texels, which it may not when a texel stores a time.
 */
export class PressedSnow {
  private readonly blocks = new Map<number, SnowBlock>();
  private readonly changed = new Set<SnowBlock>();
  private readonly texel: SnowTexel = { x: 0, z: 0, gone: 0, piled: 0 };
  /** Metres that have blown into every print so far, and that every pile has settled by. */
  filled = 0;
  settled = 0;
  private changes = 0;
  private sweep: IterableIterator<SnowBlock> | null = null;

  get size(): number {
    return this.blocks.size;
  }

  blockAt(column: number, row: number): SnowBlock | undefined {
    return this.blocks.get(keyOf(column, row));
  }

  all(): IterableIterator<SnowBlock> {
    return this.blocks.values();
  }

  /** The blocks changed since this was last asked. */
  takeChanged(): readonly SnowBlock[] {
    const list = [...this.changed];
    this.changed.clear();
    return list;
  }

  /** What is gone and piled at a point, from the nearest texel. The same object every time. */
  at(x: number, z: number): Readonly<SnowTexel> {
    const { texel } = this;
    const block = this.blockAt(Math.floor(x / BLOCK_METRES), Math.floor(z / BLOCK_METRES));
    texel.x = x;
    texel.z = z;
    texel.gone = 0;
    texel.piled = 0;
    if (!block) return texel;
    const column = Math.floor(x / PRESS_TEXEL) - block.column * BLOCK_TEXELS;
    const row = Math.floor(z / PRESS_TEXEL) - block.row * BLOCK_TEXELS;
    this.read(block, (row * BLOCK_TEXELS + column) * 2);
    return texel;
  }

  /**
   * Runs `change` on every texel within a rectangle, and keeps what it sets.
   * Leave a margin of a few texels round a shape: a texel that was visited is
   * known to be flat, and one that was not has no level to blend with.
   */
  edit(
    minX: number,
    minZ: number,
    maxX: number,
    maxZ: number,
    change: (texel: SnowTexel) => void,
  ): void {
    const firstColumn = Math.floor(minX / PRESS_TEXEL);
    const lastColumn = Math.floor(maxX / PRESS_TEXEL);
    const firstRow = Math.floor(minZ / PRESS_TEXEL);
    const lastRow = Math.floor(maxZ / PRESS_TEXEL);
    for (let r = Math.floor(firstRow / BLOCK_TEXELS); r * BLOCK_TEXELS <= lastRow; r += 1) {
      for (let c = Math.floor(firstColumn / BLOCK_TEXELS); c * BLOCK_TEXELS <= lastColumn; c += 1) {
        const block = this.blockAt(c, r) ?? this.addBlock(c, r);
        const left = c * BLOCK_TEXELS;
        const top = r * BLOCK_TEXELS;
        const toRow = Math.min(lastRow - top, BLOCK_TEXELS - 1);
        const toColumn = Math.min(lastColumn - left, BLOCK_TEXELS - 1);
        for (let row = Math.max(0, firstRow - top); row <= toRow; row += 1) {
          for (let column = Math.max(0, firstColumn - left); column <= toColumn; column += 1) {
            this.texel.x = (left + column + 0.5) * PRESS_TEXEL;
            this.texel.z = (top + row + 0.5) * PRESS_TEXEL;
            const at = (row * BLOCK_TEXELS + column) * 2;
            this.read(block, at);
            change(this.texel);
            this.write(block, at);
            block.lasting ||= lasts(this.texel);
          }
        }
        this.changes += 1;
        block.changedAt = this.changes;
        this.mark(block);
      }
    }
  }

  /**
   * Time passing: `filling` metres blow into every print, piles settle by
   * `settling`. One block a call is looked over: a print that has filled is
   * forgotten, and a trench deeper than the deepest snow left there
   * (`depthAt`) is cut down to it, or it would open again in the next snowfall.
   */
  pass(
    filling: number,
    settling: number,
    depthAt: (x: number, z: number) => number,
    farFrom: { x: number; z: number },
  ): void {
    this.filled += filling;
    this.settled += settling;
    if (this.filled > REWIND_AT || this.settled > REWIND_AT) this.rewind();
    this.sweep ??= this.blocks.values();
    const next = this.sweep.next();
    if (next.done) this.sweep = null;
    else this.lookOver(next.value, depthAt, farFrom);
  }

  /** Forgets everything: the clock was moved, or the snow is gone. */
  clear(): void {
    for (const block of this.blocks.values()) this.empty(block);
    this.blocks.clear();
  }

  /** What the save keeps: the blocks worth it, the last changed first. */
  toSave(): SavedSnow {
    const { filled, settled } = this;
    const kept = [...this.blocks.values()]
      .filter((block) => block.lasting)
      .sort((a, b) => b.changedAt - a.changedAt)
      .slice(0, MOST_SAVED);
    const blocks = kept.map((block) => {
      block.packed ??= packLevels(block.levels, filled, settled);
      return { column: block.column, row: block.row, levels: block.packed };
    });
    return { filled, settled, blocks };
  }

  fromSave(saved: SavedSnow): void {
    this.clear();
    this.filled = saved.filled;
    this.settled = saved.settled;
    for (const { column, row, levels } of saved.blocks) {
      const block = this.addBlock(column, row);
      block.levels.set(unpackLevels(levels));
      block.lasting = true;
      this.mark(block);
    }
  }

  /** The graphics card and the save both have an old copy of it now. */
  private mark(block: SnowBlock): void {
    block.packed = null;
    this.changed.add(block);
  }

  private lookOver(
    block: SnowBlock,
    depthAt: (x: number, z: number) => number,
    farFrom: { x: number; z: number },
  ): void {
    const middleX = (block.column + 0.5) * BLOCK_METRES;
    const middleZ = (block.row + 0.5) * BLOCK_METRES;
    const deepest = depthAt(middleX, middleZ);
    const deep = deepest > 0 ? deepest + 0.05 : 0;
    let gone = 0;
    let piled = 0;
    let cut = false;
    for (let at = 0; at < TEXELS * 2; at += 2) {
      this.read(block, at);
      if (this.texel.gone > deep) {
        this.texel.gone = deep;
        this.write(block, at);
        cut = true;
      }
      gone = Math.max(gone, this.texel.gone);
      piled = Math.max(piled, this.texel.piled);
    }
    if (cut) this.mark(block);
    block.lasting = lasts({ gone, piled });
    const away = Math.hypot(middleX - farFrom.x, middleZ - farFrom.z) > 40;
    const tooMany = this.blocks.size > MOST_BLOCKS && !block.lasting && away;
    if ((gone > NOTHING || piled > NOTHING) && !tooMany) return;
    this.empty(block);
    this.blocks.delete(keyOf(block.column, block.row));
  }

  private read(block: SnowBlock, at: number): void {
    this.texel.gone = Math.max(0, block.levels[at]! * LEVEL_UNIT - this.filled);
    this.texel.piled = Math.max(0, block.levels[at + 1]! * LEVEL_UNIT - this.settled);
  }

  private write(block: SnowBlock, at: number): void {
    block.levels[at] = levelOf(this.texel.gone + this.filled);
    block.levels[at + 1] = levelOf(this.texel.piled + this.settled);
  }

  private addBlock(column: number, row: number): SnowBlock {
    const levels = new Uint16Array(TEXELS * 2);
    const bytes = new Uint8Array(levels.buffer);
    const nothing = { changedAt: this.changes, lasting: false, packed: null };
    const block: SnowBlock = { column, row, levels, bytes, ...nothing };
    this.blocks.set(keyOf(column, row), block);
    return block;
  }

  /** Leaves nothing in it, and has the card told so. */
  private empty(block: SnowBlock): void {
    block.levels.fill(0);
    this.mark(block);
  }

  /** Brings every level down by what the clocks have counted, and starts them again. */
  private rewind(): void {
    const filled = Math.round(this.filled / LEVEL_UNIT);
    const settled = Math.round(this.settled / LEVEL_UNIT);
    for (const block of this.blocks.values()) {
      for (let at = 0; at < TEXELS * 2; at += 2) {
        block.levels[at] = Math.max(0, block.levels[at]! - filled);
        block.levels[at + 1] = Math.max(0, block.levels[at + 1]! - settled);
      }
      this.mark(block);
    }
    this.filled = 0;
    this.settled = 0;
  }
}
