import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { TILE_SAMPLES, tileCounts } from "../terrain/buildGroundTile";
import type { Ground } from "../terrain/Ground";
import type { HeightGrid } from "../terrain/HeightGrid";
import type { RockShape } from "./rockShape";
import { scatterTileStones, TILE_METRES } from "./tileStones";

/** Metres before a stone could be built that its tile's stones are worked out. */
const AHEAD = 200;

type DueTile = { readonly column: number; readonly row: number; readonly distance: number };
type Scatter = Generator<void, RockShape[], void>;

/**
 * The stones of a bigger world past today's island, worked out one 512 m
 * tile at a time as the player nears it.
 *
 * A tile is done once, the first time the player comes within reach of it
 * and its ground has grown, and never again. A step does a third of one
 * tile at most; the 200 m before any of its stones could be built leave
 * time for the rest.
 */
export class StoneTiles {
  private readonly done: Uint8Array;
  /** The tile being worked out, a step at a time. */
  private scattering: Scatter | null = null;
  private readonly tilesAcross: number;
  private readonly tilesDown: number;

  constructor(
    private readonly grid: HeightGrid,
    private readonly ground: Ground,
    private readonly found: (stones: readonly RockShape[]) => void,
  ) {
    ({ tilesAcross: this.tilesAcross, tilesDown: this.tilesDown } = tileCounts(grid.extent));
    this.done = new Uint8Array(this.tilesAcross * this.tilesDown);
  }

  /** A step of the tile under way, or of the nearest due tile whose ground has grown. True if it did any. */
  update(eye: Vector3, reach: number): boolean {
    if (!this.scattering) {
      const next = this.dueTiles(eye, reach).find((tile) => this.grown(tile));
      if (!next) return false;
      this.scattering = this.start(next);
    }
    const step = this.scattering.next();
    if (step.done) this.finish(step.value);
    return true;
  }

  /** Works out the tile under way and every due tile whose ground has grown, before the first frame. */
  prime(eye: Vector3, reach: number): void {
    if (this.scattering) this.finish(toTheEnd(this.scattering));
    for (const tile of this.dueTiles(eye, reach)) {
      if (this.grown(tile)) this.finish(toTheEnd(this.start(tile)));
    }
  }

  /** Tiles not done yet that a stone could soon be built on, nearest first. */
  private dueTiles(eye: Vector3, reach: number): DueTile[] {
    const { originX, originZ } = this.grid.extent;
    const within = reach + AHEAD;
    const fromColumn = Math.max(0, Math.floor((eye.x - within - originX) / TILE_METRES));
    const toColumn = Math.min(
      this.tilesAcross - 1,
      Math.floor((eye.x + within - originX) / TILE_METRES),
    );
    const fromRow = Math.max(0, Math.floor((eye.z - within - originZ) / TILE_METRES));
    const toRow = Math.min(
      this.tilesDown - 1,
      Math.floor((eye.z + within - originZ) / TILE_METRES),
    );
    const due: DueTile[] = [];
    for (let row = fromRow; row <= toRow; row += 1) {
      for (let column = fromColumn; column <= toColumn; column += 1) {
        if (this.done[row * this.tilesAcross + column]) continue;
        const west = originX + column * TILE_METRES;
        const south = originZ + row * TILE_METRES;
        const dx = Math.max(west - eye.x, 0, eye.x - west - TILE_METRES);
        const dz = Math.max(south - eye.z, 0, eye.z - south - TILE_METRES);
        const distance = Math.hypot(dx, dz);
        if (distance < within) due.push({ column, row, distance });
      }
    }
    return due.sort((a, b) => a.distance - b.distance);
  }

  /** Whether the tile and the samples just past its edges have grown; asks for them if not. */
  private grown({ column, row }: DueTile): boolean {
    const [left, top] = [column * TILE_SAMPLES, row * TILE_SAMPLES];
    return this.grid.holds(left - 1, top - 1, left + TILE_SAMPLES, top + TILE_SAMPLES);
  }

  private start({ column, row }: DueTile): Scatter {
    this.done[row * this.tilesAcross + column] = 1;
    return scatterTileStones(column, row, this.grid.extent, this.ground);
  }

  private finish(stones: readonly RockShape[]): void {
    this.scattering = null;
    if (stones.length > 0) this.found(stones);
  }
}

function toTheEnd(scatter: Scatter): RockShape[] {
  for (;;) {
    const step = scatter.next();
    if (step.done) return step.value;
  }
}
