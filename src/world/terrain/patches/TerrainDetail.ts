import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { HeightGrid } from "../HeightGrid";
import { clearPatch, collectPatchMeshes, dropPatchMesh } from "./patchMeshes";
import { patchNeed } from "./patchNeed";
import {
  BUILD_BUDGET_MS,
  COARSEST_LEVEL,
  PATCH_CELLS,
  ROOT_AHEAD,
  ROOT_BUDGET_MS,
} from "./patchSizes";
import { RootSlot } from "./RootSlot";
import { LEAST_ROOM, leaveRoom, roomFor } from "../../weather/snow/snowRoom";
import { stepPatch } from "./stepPatch";
import type { TerrainPatch } from "./TerrainPatch";

/**
 * The world's ground as a tree of patches: fine near the player, coarser
 * further off, and nothing at all past the render distance, where the fog has
 * already hidden it.
 *
 * Each step grows a little of whatever root has come within reach
 * (`RootSlot`), walks the tree once (`stepPatch`), and then builds the nearest
 * of the meshes that asked for, within a time budget, so walking into new
 * ground costs a little every step rather than a stall every few seconds.
 */
export class TerrainDetail {
  private readonly slots: RootSlot[] = [];
  private readonly wanted: { patch: TerrainPatch; distance: number }[] = [];
  private reach = Infinity;
  private eye: Vector3 | null = null;
  /** Metres left free over every patch for the snow that stands on it. */
  private room = LEAST_ROOM;

  constructor(
    grid: HeightGrid,
    private readonly build: (patch: TerrainPatch) => Mesh,
  ) {
    const span = PATCH_CELLS << COARSEST_LEVEL;
    for (let row = 0; row + span < grid.rows; row += span) {
      for (let column = 0; column + span < grid.columns; column += span) {
        this.slots.push(new RootSlot(grid, column, row));
      }
    }
  }

  setReach(metres: number): void {
    this.reach = metres;
  }

  /** Every step: keeps room over the ground for snow this deep, wherever it is deepest. */
  setSnow(deepest: number): void {
    const room = roomFor(deepest);
    if (room === this.room) return;
    this.room = room;
    for (const mesh of this.meshes) leaveRoom(mesh, room);
  }

  /** Every patch mesh in existence, drawn or waiting to be swapped in. */
  get meshes(): Mesh[] {
    const found: Mesh[] = [];
    for (const { root } of this.slots) if (root) collectPatchMeshes(root, found);
    return found;
  }

  /** Grows, in the workers, every tile the roots round a point read. Before `prime`, to spare it. */
  async growAround(eye: Vector3): Promise<void> {
    const near = this.slots.filter((slot) => slot.distanceTo(eye) <= this.reach + ROOT_AHEAD);
    await Promise.all(near.map((slot) => slot.growTiles()));
  }

  /** Builds everything this point needs, at once. For the first frame. */
  prime(eye: Vector3): void {
    this.eye = eye;
    for (const slot of this.slots) {
      if (slot.distanceTo(eye) <= this.reach + ROOT_AHEAD) slot.growNow();
    }
    const settle = (patch: TerrainPatch): void => {
      const distance = this.distance(patch);
      if (distance > this.reach) return clearPatch(patch);
      if (patch.children && patchNeed(patch, distance) > 1) {
        dropPatchMesh(patch);
        patch.split = true;
        return patch.children.forEach(settle);
      }
      clearPatch(patch);
      if (!patch.empty) patch.mesh = this.make(patch);
    };
    for (const { root } of this.slots) if (root) settle(root);
  }

  /** One step: grows roots coming into reach, moves each patch one swap nearer what it should be, builds the nearest few. */
  update(eye: Vector3): void {
    this.eye = eye;
    this.growRoots(eye);
    this.wanted.length = 0;
    const context = {
      reach: this.reach,
      distanceTo: (patch: TerrainPatch) => this.distance(patch),
      want: (patch: TerrainPatch, distance: number) => this.wanted.push({ patch, distance }),
    };
    for (const { root } of this.slots) if (root) stepPatch(root, context);
    this.wanted.sort((a, b) => a.distance - b.distance);
    const started = performance.now();
    for (const { patch } of this.wanted) {
      patch.mesh = this.make(patch);
      // Swapped in by a later step, never here: its neighbours may not be ready.
      patch.mesh.setEnabled(false);
      if (performance.now() - started > BUILD_BUDGET_MS) break;
    }
  }

  /** Grows the nearest roots within reach whose tiles are here, a patch at a time, within a budget. */
  private growRoots(eye: Vector3): void {
    const started = performance.now();
    let growing = this.nearestDue(eye);
    while (growing) {
      if (growing.growSome()) growing = this.nearestDue(eye);
      if (performance.now() - started > ROOT_BUDGET_MS) return;
    }
  }

  /** The nearest root not yet grown that is within reach and ready; asks for the tiles of every other. */
  private nearestDue(eye: Vector3): RootSlot | null {
    let nearest: RootSlot | null = null;
    let nearestDistance = Infinity;
    for (const slot of this.slots) {
      if (slot.root) continue;
      const distance = slot.distanceTo(eye);
      if (distance > this.reach + ROOT_AHEAD || !slot.ready()) continue;
      if (distance < nearestDistance) [nearest, nearestDistance] = [slot, distance];
    }
    return nearest;
  }

  private make(patch: TerrainPatch): Mesh {
    const mesh = this.build(patch);
    leaveRoom(mesh, this.room);
    return mesh;
  }

  private distance(patch: TerrainPatch): number {
    const eye = this.eye!;
    return patch.distanceTo(eye.x, eye.y, eye.z);
  }
}
