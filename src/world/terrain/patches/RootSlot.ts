import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { HeightGrid } from "../HeightGrid";
import { growPatch, grownAtOnce } from "./growPatch";
import { COARSEST_LEVEL, PATCH_CELLS } from "./patchSizes";
import type { TerrainPatch } from "./TerrainPatch";

/**
 * Where one of the coarsest patches goes, and the patch once it is grown.
 *
 * A root and the 84 patches below it read every sample under them, so on a
 * big world most are never grown: only those the player comes near, from
 * tiles the workers have grown by then (`HeightGrid.holds`). A grown root is
 * kept; it is small, and the ground under it never changes.
 */
export class RootSlot {
  root: TerrainPatch | null = null;
  private growth: Generator<void, TerrainPatch, void> | null = null;
  private readonly span = PATCH_CELLS << COARSEST_LEVEL;
  private readonly minX: number;
  private readonly maxX: number;
  private readonly minZ: number;
  private readonly maxZ: number;

  constructor(
    private readonly grid: HeightGrid,
    private readonly column: number,
    private readonly row: number,
  ) {
    this.minX = grid.xOf(column);
    this.maxX = grid.xOf(column + this.span);
    this.minZ = grid.zOf(row);
    this.maxZ = grid.zOf(row + this.span);
  }

  /** Distance across the ground, leaving height out: never more than the root's own distance. */
  distanceTo(eye: Vector3): number {
    const dx = Math.max(this.minX - eye.x, 0, eye.x - this.maxX);
    const dz = Math.max(this.minZ - eye.z, 0, eye.z - this.maxZ);
    return Math.hypot(dx, dz);
  }

  /** Whether every tile the root reads is here; asks the workers for any that is not. */
  ready(): boolean {
    return this.grid.holds(...this.reads());
  }

  /** Grows every tile the root reads, in the workers. */
  growTiles(): Promise<void> {
    return this.grid.growRange(...this.reads());
  }

  /** Builds one more patch of the root; true once the root is whole. */
  growSome(): boolean {
    this.growth ??= growPatch(this.grid, COARSEST_LEVEL, this.column, this.row);
    const next = this.growth.next();
    if (!next.done) return false;
    this.root = next.value;
    this.growth = null;
    return true;
  }

  growNow(): void {
    if (this.root) return;
    this.root = grownAtOnce(
      this.growth ?? growPatch(this.grid, COARSEST_LEVEL, this.column, this.row),
    );
    this.growth = null;
  }

  /** The samples the root and its meshes read, corner to corner: its own, and one more round them. */
  private reads(): [number, number, number, number] {
    const { column, row, span } = this;
    return [column - 1, row - 1, column + span + 1, row + span + 1];
  }
}
