import {
  buildGroundTile,
  TILE_MASK,
  TILE_SHIFT,
  tileCounts,
  type GroundTile,
} from "./buildGroundTile";
import { COARSE_STEP, coarseSize, type CoarseGround } from "./coarseGround";
import { GridSurface } from "./GridSurface";
import type { LandPlan } from "./shapeGround";
import type { TilePlace, TileWorkers } from "./TileWorkers";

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
 *
 * The settlements' country and the rivers are grown before anything is
 * built (`keptTiles`); every other tile is grown by the workers when the
 * patches of drawn ground first come near it (`holds`). A tile read before it
 * arrives is grown on the spot, so this decides only where the time goes,
 * never what the ground is. What reads the whole land at once reads `coarse`.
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
  private coarseGround: Promise<CoarseGround> | null;

  /** 1 for each tile a worker has been asked for. */
  private readonly asked: Uint8Array;
  /** Every tile was grown at the start: today's island. */
  readonly holdsEveryTile: boolean;

  /**
   * `plan`: the springs and rivers the ground was shaped by, which the
   * rivers' meshes are built from. `kept`: 1 for each tile grown at the start
   * (`keptTiles`). `workers`: where the rest are grown. `coarse`: the whole
   * world every 8 m, still growing in the workers, or null where every tile
   * is kept and it is read from them.
   */
  constructor(
    readonly plan: LandPlan,
    private readonly kept: Uint8Array,
    private readonly workers: TileWorkers,
    coarse: Promise<CoarseGround> | null,
  ) {
    super(plan.extent);
    ({ tilesAcross: this.tilesAcross, tilesDown: this.tilesDown } = tileCounts(plan.extent));
    this.coarseGround = coarse;
    this.lastColumn = this.columns - 1;
    this.lastRow = this.rows - 1;
    const tiles = this.tilesAcross * this.tilesDown;
    this.heights = new Array<Float32Array | undefined>(tiles).fill(undefined);
    this.rivers = new Array<Float32Array | null>(tiles).fill(null);
    this.asked = kept.slice();
    this.holdsEveryTile = kept.every((keep) => keep === 1);
  }

  /**
   * The whole world's ground every 8 m: what reads all the land at once (the
   * mountain shade, the big map) reads this. On a bigger world the workers
   * grow it after the tiles, while the rest of the world is being built.
   */
  get coarse(): Promise<CoarseGround> {
    this.coarseGround ??= Promise.resolve(this.coarseFromTiles());
    return this.coarseGround;
  }

  /**
   * Whether every sample from one corner to the other (both included) is
   * here. If not, the workers are asked for the missing tiles, once each, and
   * they arrive in a later step.
   */
  holds(fromColumn: number, fromRow: number, toColumn: number, toRow: number): boolean {
    const missing = this.missingTiles(fromColumn, fromRow, toColumn, toRow);
    const unasked = missing.filter(([column, row]) => !this.asked[row * this.tilesAcross + column]);
    if (unasked.length > 0) void this.grow(unasked);
    return missing.length === 0;
  }

  /** `holds` without asking for what is missing: for whatever can wait until somebody comes near. */
  hasGrown(fromColumn: number, fromRow: number, toColumn: number, toRow: number): boolean {
    return this.missingTiles(fromColumn, fromRow, toColumn, toRow).length === 0;
  }

  /** Grows every tile from one corner to the other in the workers, and waits for them. */
  growRange(fromColumn: number, fromRow: number, toColumn: number, toRow: number): Promise<void> {
    return this.grow(this.missingTiles(fromColumn, fromRow, toColumn, toRow));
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
    if (this.heights[tile] === undefined) {
      // Every tile a river reaches is kept (`keptTiles`), so one that is not has none.
      if (!this.kept[tile]) return -Infinity;
      this.build(tile);
    }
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

  /** Every second sample of the tiles themselves: the coarse ground where every tile is held. */
  private coarseFromTiles(): CoarseGround {
    const { columns, rows } = coarseSize(this.extent);
    const heights = new Float32Array(columns * rows);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        heights[row * columns + column] = this.sample(column * COARSE_STEP, row * COARSE_STEP);
      }
    }
    return { heights, columns, rows };
  }

  private missingTiles(
    fromColumn: number,
    fromRow: number,
    toColumn: number,
    toRow: number,
  ): TilePlace[] {
    const clampColumn = (column: number): number =>
      Math.min(this.lastColumn, Math.max(0, column)) >> TILE_SHIFT;
    const clampRow = (row: number): number =>
      Math.min(this.lastRow, Math.max(0, row)) >> TILE_SHIFT;
    const missing: TilePlace[] = [];
    for (let row = clampRow(fromRow); row <= clampRow(toRow); row += 1) {
      for (let column = clampColumn(fromColumn); column <= clampColumn(toColumn); column += 1) {
        if (this.heights[row * this.tilesAcross + column] === undefined)
          missing.push([column, row]);
      }
    }
    return missing;
  }

  private async grow(places: readonly TilePlace[]): Promise<void> {
    for (const [column, row] of places) this.asked[row * this.tilesAcross + column] = 1;
    const grown = await this.workers.growTiles(places);
    for (const { column, row, tile } of grown) this.accept(column, row, tile);
  }

  /** Stops the workers. */
  dispose(): void {
    this.workers.dispose();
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
