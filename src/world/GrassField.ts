// Registers Mesh.thinInstance*. Nothing else pulls this in, and without it
// the whole thin-instance API is simply absent from Mesh at runtime.
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { TransformNode } from "@babylonjs/core/Meshes/transformNode";

import { BLADE_HEIGHT, createGrassBlade } from "./createGrassBlade";
import type { GrassBlockerGrid } from "./GrassBlockerGrid";
import { createBladeShape, shapeForCell, type GrassLayout } from "./grassLayout";
import { GrassSlots } from "./grassSlots";

/**
 * The ground the grass grows in: how high it is, and whether anything grows
 * there at all. Asked once per blade whenever a blade lands on new ground.
 */
export type GrassSoil = {
  heightAt(x: number, z: number): number;
  growsAt(x: number, z: number): boolean;
};

type Pusher = {
  readonly node: TransformNode;
  /** Distance from the node's position down to its underside. */
  readonly bottomOffset: number;
};

/** How close a pusher has to be before a blade starts leaning away. */
const PUSH_RADIUS = 1.15;
/** Lean of a blade at the very centre of a pusher, in radians. */
const MAX_LEAN = 1.2;
/** Seconds for a flattened blade to stand back up. */
const RECOVER_SECONDS = 0.5;
/**
 * A pusher stops touching the grass once its underside is this far above the
 * ground. Without it, jumping drags a flattened circle around under you.
 */
const LIFT_CLEARANCE = BLADE_HEIGHT;
const FLOATS_PER_MATRIX = 16;

/**
 * A patch of grass that follows the player.
 *
 * Every blade is a thin instance of one mesh, so the field is a single draw
 * call. Their transforms live in one Float32Array, and only the blades that
 * changed are sent to the GPU, in short runs (`GrassSlots`).
 *
 * The patch is a torus. A blade's slot is its world cell modulo the patch
 * width, so sliding the patch only rewrites the blocks that genuinely entered
 * it. Rebuilding the whole field instead cost 6.7 ms at half this density,
 * which is a dropped frame every time you move a metre.
 *
 * Blades lean away from anything registered as a pusher. The ground is not one,
 * and nothing becomes one by accident: it has to be added by name.
 */
export class GrassField {
  readonly mesh: Mesh;

  private readonly slots: GrassSlots;
  private readonly matrices: Float32Array;
  private readonly lean: Float32Array;
  private readonly leanX: Float32Array;
  private readonly leanZ: Float32Array;
  /** Blades that are bent or still standing back up. */
  private readonly moving = new Set<number>();
  private readonly pushers: Pusher[] = [];
  /** Rectangles where no grass grows, such as the ground under a house. */
  private blockers: GrassBlockerGrid | null = null;

  private originCellX = 0;
  private originCellZ = 0;

  private readonly shape = createBladeShape();
  private readonly scratchScale = new Vector3(1, 1, 1);
  private readonly scratchAxis = new Vector3(0, 0, 1);
  private readonly scratchPosition = new Vector3();
  private readonly scratchLeanTurn = new Quaternion();
  private readonly scratchYawTurn = new Quaternion();
  private readonly scratchTurn = new Quaternion();
  private readonly scratchMatrix = new Matrix();

  constructor(
    scene: Scene,
    private readonly grass: GrassLayout,
    private readonly soil: GrassSoil,
  ) {
    // Short of the edge by one slide, so the square's own edge is never seen.
    const slide = grass.recentreStepCells * grass.cellSize;
    this.mesh = createGrassBlade(scene, grass.reach - slide);
    this.slots = new GrassSlots(grass.patchCells, grass.recentreStepCells);
    this.matrices = new Float32Array(grass.bladeCount * FLOATS_PER_MATRIX);
    this.lean = new Float32Array(grass.bladeCount);
    this.leanX = new Float32Array(grass.bladeCount);
    this.leanZ = new Float32Array(grass.bladeCount);
    for (let index = 0; index < grass.bladeCount; index += 1) this.writeBlade(index);
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, FLOATS_PER_MATRIX, false);
  }

  /**
   * Anything added here flattens the grass it walks through.
   *
   * `bottomOffset` is how far the object's underside sits below its own
   * position, so the grass knows when it has been lifted clear.
   */
  addPusher(node: TransformNode, bottomOffset = 0): void {
    this.pushers.push({ node, bottomOffset });
  }

  /**
   * Keeps grass out of stones, trunks and walls, and shortens it beside them.
   * Blades with nothing left are scaled to nothing, which costs no draw call
   * and no branch in the shader.
   *
   * Takes every blocker at once because applying them rewrites all 200,000
   * blades, and doing that per object would be that work many times over.
   */
  setBlockers(blockers: GrassBlockerGrid): void {
    this.blockers = blockers;
    for (let index = 0; index < this.grass.bladeCount; index += 1) this.writeBlade(index);
    this.mesh.thinInstanceBufferUpdated("matrix");
  }

  /**
   * Rewrites only the blades standing over one patch of ground.
   *
   * `setBlockers` rewrites all 200,000, which is right once at build time and
   * far too much for a square of ground broken by a hoe. The changed blades go
   * to the GPU as the short runs everything else here uses.
   */
  refreshArea(minX: number, minZ: number, maxX: number, maxZ: number): void {
    const { cellSize, patchCells } = this.grass;
    for (
      let cellZ = Math.floor(minZ / cellSize);
      cellZ <= Math.floor(maxZ / cellSize);
      cellZ += 1
    ) {
      if (cellZ < this.originCellZ || cellZ >= this.originCellZ + patchCells) continue;
      const row = wrapSlot(cellZ, patchCells);
      for (
        let cellX = Math.floor(minX / cellSize);
        cellX <= Math.floor(maxX / cellSize);
        cellX += 1
      ) {
        if (cellX < this.originCellX || cellX >= this.originCellX + patchCells) continue;
        this.refreshSlot(this.slots.slotOf(wrapSlot(cellX, patchCells), row));
      }
    }
  }

  update(seconds: number, focus: Vector3): void {
    this.followFocus(focus);
    this.applyPushers();
    this.relax(seconds);
    this.slots.flush(this.sendChanged);
  }

  /** Sends one run of changed blades to the GPU. */
  private readonly sendChanged = (firstSlot: number, count: number): void => {
    const from = firstSlot * FLOATS_PER_MATRIX;
    const run = this.matrices.subarray(from, from + count * FLOATS_PER_MATRIX);
    this.mesh.thinInstancePartialBufferUpdate("matrix", run, from);
  };

  /** Slides the patch along with the player, in whole steps of several cells. */
  private followFocus(focus: Vector3): void {
    const half = this.grass.patchCells / 2;
    const step = this.grass.recentreStepCells;
    const wantedX = Math.round(Math.floor(focus.x / this.grass.cellSize) / step) * step - half;
    const wantedZ = Math.round(Math.floor(focus.z / this.grass.cellSize) / step) * step - half;
    if (wantedX === this.originCellX && wantedZ === this.originCellZ) return;

    this.slideTo(wantedX, wantedZ);
  }

  /** Rewrites only the slots whose world cell changed. */
  private slideTo(nextX: number, nextZ: number): void {
    const shiftX = nextX - this.originCellX;
    const shiftZ = nextZ - this.originCellZ;
    const previousX = this.originCellX;
    const previousZ = this.originCellZ;
    this.originCellX = nextX;
    this.originCellZ = nextZ;

    // A jump longer than the patch replaces all of it anyway.
    if (Math.abs(shiftX) >= this.grass.patchCells || Math.abs(shiftZ) >= this.grass.patchCells) {
      for (let index = 0; index < this.grass.bladeCount; index += 1) this.refreshSlot(index);
      return;
    }

    const firstColumn = shiftX > 0 ? previousX : nextX;
    for (let step = 0; step < Math.abs(shiftX); step += 1) {
      const column = wrapSlot(firstColumn + step, this.grass.patchCells);
      for (let row = 0; row < this.grass.patchCells; row += 1) {
        this.refreshSlot(this.slots.slotOf(column, row));
      }
    }

    const firstRow = shiftZ > 0 ? previousZ : nextZ;
    for (let step = 0; step < Math.abs(shiftZ); step += 1) {
      const row = wrapSlot(firstRow + step, this.grass.patchCells);
      for (let column = 0; column < this.grass.patchCells; column += 1) {
        this.refreshSlot(this.slots.slotOf(column, row));
      }
    }
  }

  /** A slot that lands on new ground forgets whatever was standing on it. */
  private refreshSlot(index: number): void {
    this.lean[index] = 0;
    this.moving.delete(index);
    this.writeBlade(index);
    this.slots.markChanged(index);
  }

  private applyPushers(): void {
    for (const pusher of this.pushers) {
      const centre = pusher.node.position;

      // How much of the pusher is still down in the grass. Jump clear and it
      // stops touching anything, instead of dragging a flat circle with it.
      const lift = centre.y - pusher.bottomOffset - this.soil.heightAt(centre.x, centre.z);
      if (lift >= LIFT_CLEARANCE) continue;
      const groundedShare = 1 - Math.max(0, lift) / LIFT_CLEARANCE;

      const centreCellX = Math.floor(centre.x / this.grass.cellSize);
      const centreCellZ = Math.floor(centre.z / this.grass.cellSize);
      const reach = Math.ceil(PUSH_RADIUS / this.grass.cellSize);

      for (let cellZ = centreCellZ - reach; cellZ <= centreCellZ + reach; cellZ += 1) {
        if (cellZ < this.originCellZ || cellZ >= this.originCellZ + this.grass.patchCells) continue;
        const row = wrapSlot(cellZ, this.grass.patchCells);
        for (let cellX = centreCellX - reach; cellX <= centreCellX + reach; cellX += 1) {
          if (cellX < this.originCellX || cellX >= this.originCellX + this.grass.patchCells)
            continue;
          const column = wrapSlot(cellX, this.grass.patchCells);
          this.pushBlade(this.slots.slotOf(column, row), centre, groundedShare);
        }
      }
    }
  }

  private pushBlade(index: number, centre: Vector3, groundedShare: number): void {
    const baseX = this.matrices[index * FLOATS_PER_MATRIX + 12] ?? 0;
    const baseZ = this.matrices[index * FLOATS_PER_MATRIX + 14] ?? 0;
    const awayX = baseX - centre.x;
    const awayZ = baseZ - centre.z;
    const distance = Math.hypot(awayX, awayZ);
    if (distance >= PUSH_RADIUS) return;

    // Fully flattened underfoot, easing off to nothing at the edge of reach.
    const strength = (1 - distance / PUSH_RADIUS) * groundedShare;
    if (strength <= (this.lean[index] ?? 0)) return;

    this.lean[index] = strength;
    const spread = distance > 1e-4 ? distance : 1;
    this.leanX[index] = awayX / spread;
    this.leanZ[index] = awayZ / spread;
    this.moving.add(index);
  }

  /** Stands bent blades back up a little, and marks them to be sent. */
  private relax(seconds: number): void {
    const recovery = seconds / RECOVER_SECONDS;
    for (const index of this.moving) {
      const next = Math.max(0, (this.lean[index] ?? 0) - recovery);
      this.lean[index] = next;
      this.writeBlade(index);
      this.slots.markChanged(index);
      if (next <= 0) this.moving.delete(index);
    }
  }

  private writeBlade(index: number): void {
    const column = this.slots.columnOf(index);
    const row = this.slots.rowOf(index);
    // The one world cell inside the patch whose slot is this one.
    const cellX = this.originCellX + wrapSlot(column - this.originCellX, this.grass.patchCells);
    const cellZ = this.originCellZ + wrapSlot(row - this.originCellZ, this.grass.patchCells);
    shapeForCell(cellX, cellZ, this.shape, this.grass);

    const x = cellX * this.grass.cellSize + this.shape.offsetX;
    const z = cellZ * this.grass.cellSize + this.shape.offsetZ;
    this.scratchPosition.set(x, this.soil.heightAt(x, z), z);
    const left = this.soil.growsAt(x, z) ? (this.blockers?.grassLeftAt(x, z) ?? 1) : 0;
    // A stub a few centimetres tall reads as a speck, not grass: gone instead.
    const shown = left >= 0.15 ? 1 : 0;
    this.scratchScale.set(shown, shown * this.shape.height * left, shown);

    const push = this.lean[index] ?? 0;
    const lean = push * MAX_LEAN;
    const leanX = this.leanX[index] ?? 0;
    const leanZ = this.leanZ[index] ?? 0;

    Quaternion.RotationYawPitchRollToRef(this.shape.yaw, 0, 0, this.scratchYawTurn);
    if (lean > 0) {
      // Tipping the blade towards a horizontal direction means turning about the
      // axis at right angles to it.
      this.scratchAxis.set(leanZ, 0, -leanX);
      Quaternion.RotationAxisToRef(this.scratchAxis, lean, this.scratchLeanTurn);
      // a.multiplyToRef(b) is the Hamilton product a * b, which applies b FIRST.
      // The lean axis is a world direction, so the blade's own yaw has to be
      // spent before it; the other order rotates the lean by each blade's yaw
      // and every blade falls a different way.
      this.scratchLeanTurn.multiplyToRef(this.scratchYawTurn, this.scratchTurn);
    } else {
      this.scratchTurn.copyFrom(this.scratchYawTurn);
    }

    Matrix.ComposeToRef(
      this.scratchScale,
      this.scratchTurn,
      this.scratchPosition,
      this.scratchMatrix,
    );
    this.scratchMatrix.copyToArray(this.matrices, index * FLOATS_PER_MATRIX);
  }
}

/** Maps a world cell onto its slot in the patch, for any sign. */
function wrapSlot(cell: number, patchCells: number): number {
  return ((cell % patchCells) + patchCells) % patchCells;
}
