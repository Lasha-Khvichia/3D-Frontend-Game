import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { ToHalfFloat } from "@babylonjs/core/Misc/textureTools";
import type { Scene } from "@babylonjs/core/scene";
import { COARSE_SPACING, coarseHeightAt, type CoarseGround } from "../terrain/coarseGround";
import type { HeightGrid } from "../terrain/HeightGrid";
import { DEEP_SEA_FLOOR, SEA_LEVEL } from "../terrain/terrainConstants";
import { waterField } from "./waterField";

/** Cells a side, 8 m each: 3 km round the player, past the farthest fog. */
const CELLS = 384;
/** Cells the player may move from the middle before it follows: it still reaches 1,280 m ahead. */
const FOLLOW_AFTER = 32;

/**
 * How far the sea bed lies under the sea round the player, for waves to feel:
 * they grow small in the shallows and end at the shore.
 *
 * The shaders read it as a map and the swimmer asks `heightAt`. Both read the
 * same coarse ground with the same straight lines between samples, so the
 * wave drawn is the wave floated on. Until that ground has grown, everywhere
 * is land and the sea is flat.
 */
export class SeaBedMap {
  private coarse: CoarseGround | null = null;
  private readonly texture: RawTexture;
  private readonly data = new Uint16Array(CELLS * CELLS * 4);
  private column = Number.NaN;
  private row = Number.NaN;
  private eyeX = 0;
  private eyeZ = 0;
  /** Settles once the sea bed is known, and so the waves have their right size. */
  readonly ready: Promise<void>;

  constructor(
    scene: Scene,
    private readonly grid: HeightGrid,
  ) {
    // RGBA, though one number is kept: a one-channel raw texture sampled black.
    this.texture = RawTexture.CreateRGBATexture(
      this.data,
      CELLS,
      CELLS,
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
      Constants.TEXTURETYPE_HALF_FLOAT,
    );
    this.texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    this.ready = grid.coarse.then((coarse) => {
      this.coarse = coarse;
      this.follow(this.eyeX, this.eyeZ);
    });
  }

  /** Metres the ground here stands over the sea's level, below 0 for sea bed. */
  heightAt(x: number, z: number): number {
    if (!this.coarse) return 0;
    return coarseHeightAt(this.coarse, this.grid.extent, x, z) - SEA_LEVEL;
  }

  /** Every step: moves the map when the player has gone far enough from its middle. */
  follow(x: number, z: number): void {
    const { coarse } = this;
    this.eyeX = x;
    this.eyeZ = z;
    if (!coarse) return;
    const { originX, originZ } = this.grid.extent;
    const column = Math.round((x - originX) / COARSE_SPACING) - CELLS / 2;
    const row = Math.round((z - originZ) / COARSE_SPACING) - CELLS / 2;
    const walked = Math.max(Math.abs(column - this.column), Math.abs(row - this.row));
    if (walked < FOLLOW_AFTER) return;
    this.column = column;
    this.row = row;
    for (let r = 0; r < CELLS; r += 1) {
      for (let c = 0; c < CELLS; c += 1) {
        this.data[(r * CELLS + c) * 4] = ToHalfFloat(bedOver(coarse, column + c, row + r));
      }
    }
    this.texture.update(this.data);
    // Half a cell back: a texture holds each sample at the middle of its texel.
    waterField.bedX = originX + (column - 0.5) * COARSE_SPACING;
    waterField.bedZ = originZ + (row - 0.5) * COARSE_SPACING;
    waterField.bedSize = CELLS * COARSE_SPACING;
    waterField.bed = this.texture;
  }
}

/** One coarse sample over the sea's level. Past the end of the world it is deep sea. */
function bedOver(coarse: CoarseGround, column: number, row: number): number {
  const { heights, columns, rows } = coarse;
  if (column < 0 || row < 0 || column >= columns || row >= rows) return DEEP_SEA_FLOOR - SEA_LEVEL;
  return heights[row * columns + column]! - SEA_LEVEL;
}
