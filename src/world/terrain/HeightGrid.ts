import {
  buildGroundTile,
  TILE_MASK,
  TILE_SAMPLES,
  TILE_SHIFT,
  type GroundTile,
} from "./buildGroundTile";
import { GridSurface } from "./GridSurface";
import type { LandPlan } from "./shapeGround";

/**
 * The height of the whole world, sampled every 4 m, and the river water
 * standing over it.
 *
 * Everything that needs the ground reads this: the terrain mesh, the player's
 * feet, the grass, the trees. That is the point of it. Reading the height
 * function directly would give the player a different surface from the one
 * drawn — the mesh is flat between its corners and the function is not — and
 * the difference shows up as feet sinking into hillsides or hovering off them.
 *
 * Kept in tiles of 512 m, each built from the land's plan the first time
 * anything reads it (`buildGroundTile`). Nothing is ever written to it: every
 * change the land gets (smoothing, spring hills, river channels) is part of
 * building a tile.
 */
export class HeightGrid extends GridSurface {
  /** Each tile's heights, or undefined until something reads it. */
  private readonly heights: (Float32Array | undefined)[];
  /** Each tile's river water, or null where no river comes near. */
  private readonly rivers: (Float32Array | null)[];
  /** Tiles along x. */
  readonly tilesAcross: number;
  /** Tiles along z. */
  readonly tilesDown: number;
  private readonly lastColumn: number;
  private readonly lastRow: number;

  /** The springs and rivers the ground was shaped by: what the rivers' meshes are built from. */
  constructor(readonly plan: LandPlan) {
    super(plan.extent);
    this.tilesAcross = Math.ceil(this.columns / TILE_SAMPLES);
    this.tilesDown = Math.ceil(this.rows / TILE_SAMPLES);
    this.lastColumn = this.columns - 1;
    this.lastRow = this.rows - 1;
    const tiles = this.tilesAcross * this.tilesDown;
    this.heights = new Array<Float32Array | undefined>(tiles).fill(undefined);
    this.rivers = new Array<Float32Array | null>(tiles).fill(null);
  }

  /** Takes a tile built elsewhere, in a worker. A tile already built here is kept: they are identical. */
  accept(column: number, row: number, tile: GroundTile): void {
    const index = row * this.tilesAcross + column;
    if (this.heights[index] !== undefined) return;
    this.heights[index] = tile.heights;
    this.rivers[index] = tile.rivers;
  }

  /** The stored sample, clamped to the edge of the grid. The hottest read in the game. */
  override sample(column: number, row: number): number {
    const c = column < 0 ? 0 : column > this.lastColumn ? this.lastColumn : column;
    const r = row < 0 ? 0 : row > this.lastRow ? this.lastRow : row;
    const tile = (r >> TILE_SHIFT) * this.tilesAcross + (c >> TILE_SHIFT);
    const heights = this.heights[tile] ?? this.build(tile);
    return heights[((r & TILE_MASK) << TILE_SHIFT) | (c & TILE_MASK)] ?? 0;
  }

  /** River surface at a sample, or minus infinity where there is none, or off the grid. */
  riverAt(column: number, row: number): number {
    if (column < 0 || row < 0 || column > this.lastColumn || row > this.lastRow) return -Infinity;
    const tile = (row >> TILE_SHIFT) * this.tilesAcross + (column >> TILE_SHIFT);
    if (this.heights[tile] === undefined) this.build(tile);
    const rivers = this.rivers[tile];
    if (!rivers) return -Infinity;
    return rivers[((row & TILE_MASK) << TILE_SHIFT) | (column & TILE_MASK)] ?? -Infinity;
  }

  /**
   * The river surface at a point, blended between the samples around it that
   * have water.
   *
   * Not the nearest sample. A river falls towards the sea, and stepping from
   * one sample to the next raised the level by up to half a metre at once —
   * which near a shallow spring pushed "how deep is it here" over the wading
   * limit for a single step, and stopped the player dead in the middle of
   * the stream. Samples with no water are left out of the blend rather than
   * counted as minus infinity.
   */
  riverSurfaceAt(x: number, z: number): number {
    const { column, row, acrossX, acrossZ } = this.locate(x, z);
    let sum = 0;
    let weight = 0;
    const add = (level: number, share: number): void => {
      if (level === -Infinity) return;
      sum += level * share;
      weight += share;
    };
    add(this.riverAt(column, row), (1 - acrossX) * (1 - acrossZ));
    add(this.riverAt(column + 1, row), acrossX * (1 - acrossZ));
    add(this.riverAt(column, row + 1), (1 - acrossX) * acrossZ);
    add(this.riverAt(column + 1, row + 1), acrossX * acrossZ);
    return weight > 0 ? sum / weight : -Infinity;
  }

  protected stored(column: number, row: number): number {
    return this.sample(column, row);
  }

  /** Builds a tile on this thread: something read it before a worker had grown it. */
  private build(tile: number): Float32Array {
    const column = tile % this.tilesAcross;
    const row = Math.floor(tile / this.tilesAcross);
    const built = buildGroundTile(column, row, this.plan);
    this.accept(column, row, built);
    return built.heights;
  }
}
