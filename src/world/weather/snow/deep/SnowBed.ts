import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { ToHalfFloat } from "@babylonjs/core/Misc/textureTools";
import type { Scene } from "@babylonjs/core/scene";
import type { Ground } from "../../../terrain/Ground";
import { sendTextureBlock } from "./sendTextureBlock";
import { snowHold } from "./snowHold";
import { BED_LOWEST, BED_SAMPLES, BED_SPACING, BED_UNIT, HOLD_UNIT } from "./snowSizes";

const HALF = BED_SAMPLES / 2;
const WRAP = BED_SAMPLES - 1;
const SAMPLES = BED_SAMPLES * BED_SAMPLES;
/** Samples either side a slope is measured over: the ground is flat triangles, and snow is not. */
const EASED = 3;

export type Roofs = { roofOver(x: number, z: number): number };

/**
 * What lies under the snow round the player: the ground's height every half
 * metre, and how much of the snow each spot holds — none under a roof, on
 * water or on a face too steep for it.
 *
 * Kept here for the feet and on the graphics card for the drawn snow, which
 * read the same samples with the same straight lines between them. A sample
 * has one place in the map however far the player walks, so a step fills in
 * only the row or column that has come into reach.
 */
export class SnowBed {
  /** Height and share, packed. */
  readonly texture: RawTexture;
  /** How the ground and the share rise along x and z: what untouched snow is lit by. */
  readonly slopes: RawTexture;
  private readonly heights = new Float32Array(SAMPLES);
  private readonly holds = new Float32Array(SAMPLES);
  private readonly packed = new Uint8Array(SAMPLES * 4);
  private readonly rises = new Uint16Array(SAMPLES * 4);
  private readonly slope = { x: 0, z: 0 };
  private column = Number.NaN;
  private row = Number.NaN;

  constructor(
    private readonly scene: Scene,
    private readonly ground: Ground,
    private readonly roofs: Roofs,
  ) {
    this.texture = this.map(this.packed, Texture.NEAREST_SAMPLINGMODE);
    this.slopes = this.map(this.rises, Texture.BILINEAR_SAMPLINGMODE);
  }

  /** Every step: fills in what has come into reach. */
  follow(x: number, z: number): void {
    const column = Math.round(x / BED_SPACING);
    const row = Math.round(z / BED_SPACING);
    const overColumns = column - this.column;
    const overRows = row - this.row;
    if (overColumns === 0 && overRows === 0) return;
    this.column = column;
    this.row = row;
    const near = Math.abs(overColumns) + Math.abs(overRows) < EASED;
    if (!near) return this.fillAll();
    // Only the strips that have come into reach, on whichever side that was.
    const newRows = strips(row, overRows);
    const newColumns = strips(column, overColumns);
    for (const r of newRows) this.eachColumn((c) => this.fill(c, r));
    for (const c of newColumns) this.eachRow((r) => this.fill(c, r));
    for (const r of newRows) this.sendRow(r, r - Math.sign(overRows) * EASED);
    for (const c of newColumns) this.sendColumn(c, c - Math.sign(overColumns) * EASED);
  }

  /** How much of the fallen snow a spot holds, with straight lines between samples. */
  holdAt(x: number, z: number): number {
    return this.between(this.holds, x, z) ?? this.workOutHold(x, z);
  }

  heightAt(x: number, z: number): number {
    return this.between(this.heights, x, z) ?? this.ground.heightAt(x, z);
  }

  private map(data: Uint8Array | Uint16Array, sampling: number): RawTexture {
    const type =
      data instanceof Uint16Array
        ? Constants.TEXTURETYPE_HALF_FLOAT
        : Constants.TEXTURETYPE_UNSIGNED_BYTE;
    const texture = RawTexture.CreateRGBATexture(
      data,
      BED_SAMPLES,
      BED_SAMPLES,
      this.scene,
      false,
      false,
      sampling,
      type,
    );
    // Read by wrapping round, which a raw texture does not do unless told to.
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    return texture;
  }

  private between(values: Float32Array, x: number, z: number): number | null {
    const c = Math.floor(x / BED_SPACING);
    const r = Math.floor(z / BED_SPACING);
    const far = Math.max(Math.abs(c - this.column), Math.abs(r - this.row));
    if (!(far < HALF - 1)) return null;
    const acrossX = x / BED_SPACING - c;
    const acrossZ = z / BED_SPACING - r;
    const near = (r & WRAP) * BED_SAMPLES;
    const beyond = ((r + 1) & WRAP) * BED_SAMPLES;
    const [left, right] = [c & WRAP, (c + 1) & WRAP];
    const low = values[near + left]! * (1 - acrossX) + values[near + right]! * acrossX;
    const high = values[beyond + left]! * (1 - acrossX) + values[beyond + right]! * acrossX;
    return low + (high - low) * acrossZ;
  }

  private eachColumn(visit: (column: number) => void): void {
    for (let c = this.column - HALF; c < this.column + HALF; c += 1) visit(c);
  }

  private eachRow(visit: (row: number) => void): void {
    for (let r = this.row - HALF; r < this.row + HALF; r += 1) visit(r);
  }

  private fillAll(): void {
    this.eachRow((r) => this.eachColumn((c) => this.fill(c, r)));
    this.eachRow((r) => this.eachColumn((c) => this.lean(c, r)));
    this.texture.update(this.packed);
    this.slopes.update(this.rises);
  }

  private fill(column: number, row: number): void {
    const x = column * BED_SPACING;
    const z = row * BED_SPACING;
    const at = (row & WRAP) * BED_SAMPLES + (column & WRAP);
    const height = this.ground.heightAt(x, z);
    const hold = this.workOutHold(x, z);
    this.heights[at] = height;
    this.holds[at] = hold;
    const level = Math.max(0, Math.round((height - BED_LOWEST) / BED_UNIT));
    const share = Math.round(hold / HOLD_UNIT);
    this.packed[at * 4] = level >> 12;
    this.packed[at * 4 + 1] = (level >> 4) & 255;
    this.packed[at * 4 + 2] = ((level & 15) << 4) | (share >> 8);
    this.packed[at * 4 + 3] = share & 255;
  }

  /** How the ground and the share rise here, from the samples either side. */
  private lean(column: number, row: number): void {
    const rise = (values: Float32Array, overColumns: number, overRows: number): number => {
      const at = (c: number, r: number): number => values[(r & WRAP) * BED_SAMPLES + (c & WRAP)]!;
      const before = at(column - overColumns, row - overRows);
      const after = at(column + overColumns, row + overRows);
      return ToHalfFloat((after - before) / (2 * (overColumns + overRows) * BED_SPACING));
    };
    const at = ((row & WRAP) * BED_SAMPLES + (column & WRAP)) * 4;
    this.rises[at] = rise(this.heights, EASED, 0);
    this.rises[at + 1] = rise(this.heights, 0, EASED);
    this.rises[at + 2] = rise(this.holds, 1, 0);
    this.rises[at + 3] = rise(this.holds, 0, 1);
  }

  private workOutHold(x: number, z: number): number {
    if (this.roofs.roofOver(x, z) > -Infinity) return 0;
    this.ground.slopeAt(x, z, this.slope);
    const above = this.ground.heightAt(x, z) - this.ground.waterSurfaceAt(x, z);
    return snowHold(x, z, above, Math.hypot(this.slope.x, this.slope.z));
  }

  /** `leaning` is the row a little further in, whose slopes can be measured now this one is known. */
  private sendRow(row: number, leaning: number): void {
    this.eachColumn((c) => this.lean(c, leaning));
    this.send(this.texture, this.packed, 0, row & WRAP, BED_SAMPLES, 1);
    this.send(this.slopes, this.rises, 0, leaning & WRAP, BED_SAMPLES, 1);
  }

  private sendColumn(column: number, leaning: number): void {
    this.eachRow((r) => this.lean(leaning, r));
    this.send(this.texture, this.packed, column & WRAP, 0, 1, BED_SAMPLES);
    this.send(this.slopes, this.rises, leaning & WRAP, 0, 1, BED_SAMPLES);
  }

  private send(
    texture: RawTexture,
    data: Uint8Array | Uint16Array,
    left: number,
    top: number,
    width: number,
    height: number,
  ): void {
    const strip = data.slice(0, width * height * 4);
    for (let r = 0; r < height; r += 1) {
      const from = ((top + r) * BED_SAMPLES + left) * 4;
      strip.set(data.subarray(from, from + width * 4), r * width * 4);
    }
    sendTextureBlock(this.scene, texture, strip, { left, top, width, height });
  }
}

/** The rows or columns that have come into reach after moving by `over`. */
function strips(middle: number, over: number): number[] {
  return Array.from({ length: Math.abs(over) }, (_, i) =>
    over > 0 ? middle + HALF - 1 - i : middle - HALF + i,
  );
}
