import type { Material } from "@babylonjs/core/Materials/material";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { WorldEntity } from "../../core/WorldEntity";
import { createSea } from "./createSea";
import type { Ground } from "./Ground";
import { HeightGrid } from "./HeightGrid";
import { buildRoads } from "../roads/buildRoads";
import { terrainMaterial } from "./terrainMaterial";
import { Rivers } from "./rivers/Rivers";
import { landInside } from "./islandShape";
import { SEA_LEVEL } from "./terrainConstants";
import { createPatchMesh } from "./patches/createPatchMesh";
import { TerrainDetail } from "./patches/TerrainDetail";
import { GroundDetail } from "./groundDetail/GroundDetail";

/**
 * The island: the ground, the sea around it, and the answers to "how high is
 * the ground here" and "how deep is the water".
 *
 * The answers come from the height grid, which answers for the whole island
 * and keeps it in tiles, each built from the land's plan when first read. The
 * ground you see is built from it a patch at a time around the player — see
 * `TerrainDetail` — so nothing that asks a height ever depends on what
 * happens to be drawn.
 */
export class Terrain extends WorldEntity implements Ground {
  readonly grid: HeightGrid;
  readonly rivers: Rivers;
  /** What the road-maker laid, and how many roads it could not find a dry way for. */
  readonly roads: ReturnType<typeof buildRoads>;
  /** The drawn ground: built around the player, and refined as they move. */
  readonly detail: TerrainDetail;
  /** The photographed earth, grass, sand and rock laid over the painted ground. */
  readonly groundDetail: GroundDetail;
  private readonly sea: ReturnType<typeof createSea>;

  /** `grid` comes from `buildHeightGrid`, already cut by the rivers: every mesh here stands on the finished island. */
  constructor(scene: Scene, grid: HeightGrid) {
    super();
    this.grid = grid;
    this.rivers = new Rivers(scene, grid, grid.plan.rivers);

    // After the rivers, so a road can bend to a bridge; before any patch is
    // built, because a road is painted into the ground's own colours.
    this.roads = buildRoads(this.grid, (x, z) => this.waterDepthAt(x, z), this.rivers.crossings);

    const material = terrainMaterial(scene);
    // Starts Off; the settings choose its quality, and that fetches the scans.
    this.groundDetail = new GroundDetail(scene, material);

    const waterAt = (column: number, row: number): number =>
      Math.max(SEA_LEVEL, this.grid.riverAt(column, row));
    this.detail = new TerrainDetail(this.grid, (patch) => {
      const mesh = createPatchMesh(scene, this.grid, patch, waterAt);
      mesh.material = material;
      return mesh;
    });
    this.sea = createSea(scene, grid.extent);
  }

  get id(): string {
    return "terrain";
  }

  /** All the water, sea and rivers, for passes that should see straight through it. */
  get waterMeshes(): Mesh[] {
    return [this.sea.water, this.sea.floor, ...this.rivers.waterMeshes];
  }

  /** The sea's surface, which `SeaWaves` keeps under the eye. */
  get seaSurface(): Mesh {
    return this.sea.water;
  }

  /** What the sea's dark floor is made of. */
  get seaFloorMaterial(): Material | null {
    return this.sea.floor.material;
  }

  heightAt(x: number, z: number): number {
    return this.grid.heightAt(x, z);
  }

  slopeAt(x: number, z: number, out: { x: number; z: number }): void {
    this.grid.slopeAt(x, z, out);
  }

  waterSurfaceAt(x: number, z: number): number {
    return Math.max(SEA_LEVEL, this.grid.riverSurfaceAt(x, z));
  }

  waterDepthAt(x: number, z: number): number {
    return Math.max(0, this.waterSurfaceAt(x, z) - this.grid.heightAt(x, z));
  }

  inlandAt(x: number, z: number): number {
    return landInside(x, z, this.grid.plan.painted);
  }

  override dispose(): void {
    const { water, floor } = this.sea;
    for (const mesh of [...this.detail.meshes, water, floor]) mesh.dispose();
    this.rivers.dispose();
    this.groundDetail.dispose();
    this.grid.dispose();
  }
}
