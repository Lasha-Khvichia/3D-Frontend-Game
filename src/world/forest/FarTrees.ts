import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { setInstances } from "../../core/keptDrawing";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import { farTreeMaterial, type FarLook } from "./farTreeMaterial";
import type { ForestTree } from "./plantPlot";

/** Trees to a page: the buffer is handed out, and sent, a page at a time. */
const PAGE = 32;
const FLOATS = 16;
const PAGE_FLOATS = PAGE * FLOATS;
/** Pages to begin with: room for as many trees as today's island shows at once. */
const PAGES = 700;

/**
 * Every tree too far to be drawn as one, all in a single draw call: each a
 * flat picture of itself, turned to the eye (`farTreeGlsl.ts`).
 *
 * A plot's trees take whole pages of the buffer and give them back when the
 * plot is left behind, so a change sends a few kilobytes and never the lot.
 * A freed page is trees of no size, which the graphics card throws away.
 */
export class FarTrees {
  readonly mesh: Mesh;
  private trees = new Float32Array(PAGES * PAGE_FLOATS);
  private readonly free: number[] = [];
  private pages = PAGES;
  private highest = 0;

  constructor(scene: Scene, look: FarLook) {
    this.mesh = new Mesh("far-trees", scene);
    const corners = new VertexData();
    corners.positions = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
    corners.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
    corners.indices = [0, 1, 2, 0, 2, 3];
    corners.applyToMesh(this.mesh);
    this.mesh.material = farTreeMaterial(scene, look);
    this.mesh.isPickable = false;
    this.mesh.layerMask = FINE_DETAIL_LAYER;
    // They stand on every side, and their matrices are not matrices: nothing could work out a box.
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.doNotSyncBoundingInfo = true;
    this.mesh.freezeWorldMatrix();
    this.mesh.thinInstanceSetBuffer("matrix", this.trees, FLOATS, false);
    this.mesh.thinInstanceCount = PAGE;
    for (let page = PAGES - 1; page >= 0; page -= 1) this.free.push(page);
  }

  /** Puts a plot's trees in, and gives the pages they are on, to hand back later. */
  add(trees: readonly ForestTree[]): number[] {
    const pages: number[] = [];
    for (let first = 0; first < trees.length; first += PAGE) {
      const page = this.takePage();
      pages.push(page);
      const from = page * PAGE_FLOATS;
      this.trees.fill(0, from, from + PAGE_FLOATS);
      trees.slice(first, first + PAGE).forEach((tree, index) => {
        const { size, turn, shape, tint, x, y, z } = tree;
        this.trees.set(
          [size, turn, shape, 0, ...tint, 0, 0, 0, 0, 0, x, y, z, 1],
          from + index * FLOATS,
        );
      });
      this.send(page);
    }
    return pages;
  }

  remove(pages: readonly number[]): void {
    for (const page of pages) {
      this.trees.fill(0, page * PAGE_FLOATS, (page + 1) * PAGE_FLOATS);
      this.send(page);
      this.free.push(page);
    }
  }

  private takePage(): number {
    if (this.free.length === 0) this.grow();
    const page = this.free.pop()!;
    this.highest = Math.max(this.highest, page + 1);
    this.mesh.thinInstanceCount = this.highest * PAGE;
    return page;
  }

  /** Twice the room. Rare: only where more forest is in sight than anywhere before. */
  private grow(): void {
    const more = new Float32Array(this.trees.length * 2);
    more.set(this.trees);
    this.trees = more;
    setInstances(this.mesh, "matrix", more);
    for (let page = this.pages * 2 - 1; page >= this.pages; page -= 1) this.free.push(page);
    this.pages *= 2;
  }

  private send(page: number): void {
    const from = page * PAGE_FLOATS;
    const run = this.trees.subarray(from, from + PAGE_FLOATS);
    this.mesh.thinInstancePartialBufferUpdate("matrix", run, from);
  }
}
