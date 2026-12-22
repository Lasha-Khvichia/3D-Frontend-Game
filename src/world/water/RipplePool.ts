import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Scene } from "@babylonjs/core/scene";
import type { Ground } from "../terrain/Ground";
import { createPool, POOL_CELL_METRES, POOL_CELLS, slidePool, stepPool } from "./rippleStep";
import { waterField } from "./waterField";
import { POOL_STEEPEST } from "./waterLook";

const SPAN = POOL_CELLS * POOL_CELL_METRES;
/** The pool follows once the player is this many cells from its middle, in whole blocks of them. */
const FOLLOW_CELLS = 12;
/** Rows whose banks are looked up each step: the whole pool's in under a quarter of a second. */
const BANK_ROWS_PER_STEP = 12;
/** Water shallower than this is bank to a ripple. */
const SHALLOWEST = 0.015;
/** Metres: a pool whose water stands lower than this everywhere is still, and stops running. */
const STILL = 0.0006;
/** The most the water may stand over or under level, so no push can break the sum. */
const MOST = 0.4;

/**
 * The water round the player as something that moves: 24 m of it, worked out
 * on the CPU a step at a time and sent up as one small texture that the
 * sea's and the rivers' shader both read.
 *
 * It costs nothing until something stirs it, and stops when it is still again.
 */
export class RipplePool {
  private readonly pool = createPool();
  private readonly texture: RawTexture;
  private readonly bytes = new Uint8Array(POOL_CELLS * POOL_CELLS * 4);
  private left = 0;
  private near = 0;
  private running = false;
  private changed = false;
  /** The next row whose banks are to be looked up, and how many are still to do. */
  private bankRow = 0;
  private banksLeft = 0;

  constructor(
    scene: Scene,
    private readonly ground: Ground,
  ) {
    this.texture = RawTexture.CreateRGBATexture(
      this.bytes,
      POOL_CELLS,
      POOL_CELLS,
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    );
    this.texture.wrapU = Texture.CLAMP_ADDRESSMODE;
    this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    waterField.pool = this.texture;
    waterField.poolSize = SPAN;
  }

  /** Every step, before anything stirs it: keeps it under the player and moves its ripples on. */
  update(seconds: number, x: number, z: number): void {
    if (!this.running) return;
    this.follow(x, z);
    this.findBanks();
    this.running = stepPool(this.pool, seconds) > STILL;
    this.changed = true;
  }

  /**
   * Pushes the water in a circle: `push` metres up at its middle, or down
   * when negative, and `foam` from 0 to 1. The first push wakes the pool.
   */
  stir(x: number, z: number, radius: number, push: number, foam: number): void {
    if (!this.running) this.wake(x, z);
    const { height, foam: white, wet } = this.pool;
    const middleX = (x - this.left) / POOL_CELL_METRES;
    const middleZ = (z - this.near) / POOL_CELL_METRES;
    const cells = radius / POOL_CELL_METRES;
    const first = (middle: number): number => Math.max(1, Math.ceil(middle - cells));
    const last = (middle: number): number => Math.min(POOL_CELLS - 2, Math.floor(middle + cells));
    for (let row = first(middleZ); row <= last(middleZ); row += 1) {
      for (let column = first(middleX); column <= last(middleX); column += 1) {
        const away = ((column - middleX) ** 2 + (row - middleZ) ** 2) / (cells * cells);
        const at = row * POOL_CELLS + column;
        if (away >= 1 || wet[at] === 0) continue;
        const share = (1 - away) ** 2;
        height[at] = Math.min(MOST, Math.max(-MOST, height[at]! + push * share));
        white[at] = Math.max(white[at]!, foam * share);
      }
    }
  }

  /** Every drawn frame: sends the pool up if a step has changed it. */
  present(): void {
    if (!this.changed) return;
    this.changed = false;
    waterField.poolShown = this.running ? 1 : 0;
    if (!this.running) return;
    const { height, foam } = this.pool;
    const scale = 127 / (2 * POOL_CELL_METRES * POOL_STEEPEST);
    for (let row = 1; row < POOL_CELLS - 1; row += 1) {
      for (let column = 1; column < POOL_CELLS - 1; column += 1) {
        const at = row * POOL_CELLS + column;
        const along = (height[at + 1]! - height[at - 1]!) * scale;
        const across = (height[at + POOL_CELLS]! - height[at - POOL_CELLS]!) * scale;
        // Rounded: cut short, still water would lean a little and show the pool's square.
        this.bytes[at * 4] = 128 + Math.round(Math.max(-127, Math.min(127, along)));
        this.bytes[at * 4 + 1] = 128 + Math.round(Math.max(-127, Math.min(127, across)));
        this.bytes[at * 4 + 2] = foam[at]! * 255;
      }
    }
    this.texture.update(this.bytes);
    waterField.poolX = this.left - POOL_CELL_METRES / 2;
    waterField.poolZ = this.near - POOL_CELL_METRES / 2;
  }

  private wake(x: number, z: number): void {
    this.pool.height.fill(0);
    this.pool.rising.fill(0);
    this.pool.foam.fill(0);
    this.pool.wet.fill(1);
    this.left = Math.round(x / POOL_CELL_METRES - POOL_CELLS / 2) * POOL_CELL_METRES;
    this.near = Math.round(z / POOL_CELL_METRES - POOL_CELLS / 2) * POOL_CELL_METRES;
    this.running = true;
    this.lookAgain();
  }

  private follow(x: number, z: number): void {
    const over = (at: number, edge: number): number => {
      const cells = Math.round((at - edge) / POOL_CELL_METRES - POOL_CELLS / 2);
      return Math.abs(cells) < FOLLOW_CELLS ? 0 : cells;
    };
    const overColumns = over(x, this.left);
    const overRows = over(z, this.near);
    if (overColumns === 0 && overRows === 0) return;
    slidePool(this.pool, overColumns, overRows);
    this.left += overColumns * POOL_CELL_METRES;
    this.near += overRows * POOL_CELL_METRES;
    this.lookAgain();
  }

  /** Looks up every row's banks again, from the player's own outwards round the pool. */
  private lookAgain(): void {
    this.bankRow = POOL_CELLS / 2 - BANK_ROWS_PER_STEP;
    this.banksLeft = POOL_CELLS;
  }

  private findBanks(): void {
    const { wet, height, rising } = this.pool;
    for (let done = 0; done < BANK_ROWS_PER_STEP && this.banksLeft > 0; done += 1) {
      const z = this.near + this.bankRow * POOL_CELL_METRES;
      for (let column = 0; column < POOL_CELLS; column += 1) {
        const at = this.bankRow * POOL_CELLS + column;
        const x = this.left + column * POOL_CELL_METRES;
        wet[at] = this.ground.waterDepthAt(x, z) > SHALLOWEST ? 1 : 0;
        if (wet[at]) continue;
        height[at] = 0;
        rising[at] = 0;
      }
      this.bankRow = (this.bankRow + 1) % POOL_CELLS;
      this.banksLeft -= 1;
    }
  }
}
