import type { GridExtent } from "./gridExtent";
import { GRID_SPACING } from "./terrainConstants";

/**
 * A surface given by heights on the world's grid, 4 m apart, and the shape of
 * the drawn ground between them: two triangles per cell, split along the same
 * diagonal the ground's mesh uses, so a height read here is the height drawn.
 *
 * The heights themselves come from the subclass. The height grid keeps them
 * in tiles; the land's plan works some out one at a time while it is still
 * deciding where the rivers run. Both read the same surface through this.
 */
export abstract class GridSurface {
  /** Samples along x. */
  readonly columns: number;
  /** Samples along z. */
  readonly rows: number;
  private readonly originX: number;
  private readonly originZ: number;

  constructor(readonly extent: GridExtent) {
    this.columns = extent.columns;
    this.rows = extent.rows;
    this.originX = extent.originX;
    this.originZ = extent.originZ;
  }

  /** The height at one sample, which is always inside the grid. */
  protected abstract stored(column: number, row: number): number;

  /** Where a column of samples lies along x. */
  xOf(column: number): number {
    return column * GRID_SPACING + this.originX;
  }

  /** Where a row of samples lies along z. */
  zOf(row: number): number {
    return row * GRID_SPACING + this.originZ;
  }

  /** The stored sample, clamped to the edge of the grid. */
  sample(column: number, row: number): number {
    const c = Math.min(this.columns - 1, Math.max(0, column));
    const r = Math.min(this.rows - 1, Math.max(0, row));
    return this.stored(c, r);
  }

  /** Height of the drawn surface at any point. */
  heightAt(x: number, z: number): number {
    const { column, row, acrossX, acrossZ } = this.locate(x, z);
    const corner = this.sample(column, row);
    const diagonal = this.sample(column + 1, row + 1);
    // The cell is split corner to diagonal. Which half the point is in decides
    // which third corner it is measured against.
    if (acrossX >= acrossZ) {
      const side = this.sample(column + 1, row);
      return corner + (side - corner) * acrossX + (diagonal - side) * acrossZ;
    }
    const side = this.sample(column, row + 1);
    return corner + (diagonal - side) * acrossX + (side - corner) * acrossZ;
  }

  /**
   * The slope of the drawn surface at a point: how many metres it rises for
   * each metre along x and along z. Constant across each triangle.
   */
  slopeAt(x: number, z: number, out: { x: number; z: number }): void {
    const { column, row, acrossX, acrossZ } = this.locate(x, z);
    const corner = this.sample(column, row);
    const diagonal = this.sample(column + 1, row + 1);
    if (acrossX >= acrossZ) {
      const side = this.sample(column + 1, row);
      out.x = (side - corner) / GRID_SPACING;
      out.z = (diagonal - side) / GRID_SPACING;
      return;
    }
    const side = this.sample(column, row + 1);
    out.x = (diagonal - side) / GRID_SPACING;
    out.z = (side - corner) / GRID_SPACING;
  }

  /** The cell a point is in, and how far across it the point lies, 0 to 1 each way. */
  locate(x: number, z: number): { column: number; row: number; acrossX: number; acrossZ: number } {
    const gridX = (x - this.originX) / GRID_SPACING;
    const gridZ = (z - this.originZ) / GRID_SPACING;
    const column = Math.floor(gridX);
    const row = Math.floor(gridZ);
    return { column, row, acrossX: gridX - column, acrossZ: gridZ - row };
  }
}
