import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import type { PressedSnow, SnowBlock } from "./PressedSnow";
import { sendTextureBlock } from "./sendTextureBlock";
import { BLOCK_METRES, BLOCK_TEXELS, MAP_BLOCKS, MAP_TEXELS } from "./snowSizes";

const HALF = MAP_BLOCKS / 2;
const NO_CHANGES = new Uint8Array(BLOCK_TEXELS * BLOCK_TEXELS * 4);

/** The place in the map a block has: it wraps round, so a block never moves while it is near. */
const placeOf = (block: number): number => ((block % MAP_BLOCKS) + MAP_BLOCKS) % MAP_BLOCKS;

/**
 * The pressed snow round the player, on the graphics card: the blocks within
 * 25 m, each in the one place of the map its position gives it. A step sends
 * only the blocks that changed (16 KB each), and walking sends the blocks that
 * come into reach, never the whole 16 MB.
 */
export class PressMap {
  readonly texture: RawTexture;
  /** The block shown in each place, or null for untouched snow. */
  private readonly shown = new Array<SnowBlock | null>(MAP_BLOCKS * MAP_BLOCKS).fill(null);
  private column = Number.NaN;
  private row = Number.NaN;

  constructor(
    private readonly scene: Scene,
    private readonly snow: PressedSnow,
  ) {
    this.texture = RawTexture.CreateRGBATexture(
      new Uint8Array(MAP_TEXELS * MAP_TEXELS * 4),
      MAP_TEXELS,
      MAP_TEXELS,
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    );
    // A raw texture does not repeat unless told to, and this one is read by wrapping round.
    this.texture.wrapU = Texture.WRAP_ADDRESSMODE;
    this.texture.wrapV = Texture.WRAP_ADDRESSMODE;
  }

  /** Every step, after the snow has changed. */
  update(x: number, z: number): void {
    const changed = this.snow.takeChanged();
    this.follow(Math.floor(x / BLOCK_METRES), Math.floor(z / BLOCK_METRES));
    for (const block of changed) {
      if (!this.reaches(block.column, block.row)) continue;
      const kept = this.snow.blockAt(block.column, block.row) === block;
      this.show(block.column, block.row, kept ? block : null, true);
    }
  }

  private follow(column: number, row: number): void {
    if (column === this.column && row === this.row) return;
    this.column = column;
    this.row = row;
    for (let r = row - HALF; r < row + HALF; r += 1) {
      for (let c = column - HALF; c < column + HALF; c += 1) {
        this.show(c, r, this.snow.blockAt(c, r) ?? null, false);
      }
    }
  }

  private reaches(column: number, row: number): boolean {
    const overColumns = column - this.column;
    const overRows = row - this.row;
    return overColumns >= -HALF && overColumns < HALF && overRows >= -HALF && overRows < HALF;
  }

  private show(column: number, row: number, block: SnowBlock | null, changed: boolean): void {
    const [left, top] = [placeOf(column), placeOf(row)];
    const place = top * MAP_BLOCKS + left;
    if (this.shown[place] === block && !(changed && block)) return;
    this.shown[place] = block;
    sendTextureBlock(this.scene, this.texture, block?.bytes ?? NO_CHANGES, {
      left: left * BLOCK_TEXELS,
      top: top * BLOCK_TEXELS,
      width: BLOCK_TEXELS,
      height: BLOCK_TEXELS,
    });
  }
}
