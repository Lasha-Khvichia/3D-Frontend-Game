import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { setDrawnCorners, setInstances } from "../../core/keptDrawing";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { ForestTree } from "./plantPlot";

/** One mesh of a tree: how much of its index list is always drawn, and how much is leaves, which come and go. */
export type TreePart = { readonly mesh: Mesh; readonly wood: number; readonly leaves: number };

/** Trees there is room for to begin with. */
const ROOM = 48;

/**
 * Every tree of one shape drawn at one level of detail: its wood and its
 * leaves, each a single draw call however many trees there are.
 *
 * Filled afresh whenever the view has moved (`begin`, `add`, `end`). A few
 * hundred trees at most, so all of it is a few kilobytes to the graphics card.
 */
export class TreeBatch {
  private places = new Float32Array(ROOM * 16);
  private tints = new Float32Array(ROOM * 4);
  private room = ROOM;
  private count = 0;
  private leafShare = 1;
  /** Every mesh drawn whatever the count, so that no shader waits for the first tree. */
  private forced = false;

  constructor(private readonly parts: readonly TreePart[]) {
    this.handOver();
  }

  get meshes(): Mesh[] {
    return this.parts.map(({ mesh }) => mesh);
  }

  begin(): void {
    this.count = 0;
  }

  /** `size` is the tree's own, or less for a bush that is still coming into view. */
  add({ x, y, z, turn, tint }: ForestTree, size: number): void {
    if (this.count === this.room) this.grow();
    const { places, tints, count } = this;
    const [across, along] = [Math.cos(turn) * size, Math.sin(turn) * size];
    const at = count * 16;
    places[at] = across;
    places[at + 2] = -along;
    places[at + 5] = size;
    places[at + 8] = along;
    places[at + 10] = across;
    places[at + 12] = x;
    places[at + 13] = y;
    places[at + 14] = z;
    places[at + 15] = 1;
    tints[count * 4] = tint[0];
    tints[count * 4 + 1] = tint[1];
    tints[count * 4 + 2] = tint[2];
    tints[count * 4 + 3] = 1;
    this.count += 1;
  }

  end(): void {
    const { count, places, tints } = this;
    for (const { mesh } of this.parts) {
      if (count === 0) continue;
      // At a count of 0 a mesh is drawn once as itself, so it is switched off instead.
      mesh.thinInstanceCount = count;
      mesh.thinInstancePartialBufferUpdate("matrix", places.subarray(0, count * 16), 0);
      mesh.thinInstancePartialBufferUpdate("color", tints.subarray(0, count * 4), 0);
    }
    this.show();
  }

  /** How many of their leaves the trees have on. They hang in random order, so a shorter list is a thinner crown. */
  setLeafShare(share: number): void {
    if (share === this.leafShare) return;
    this.leafShare = share;
    this.show();
  }

  /** While loading: every mesh is drawn, with a tree of no size if there is no other. */
  force(on: boolean): void {
    this.forced = on;
    if (on && this.count === 0) {
      for (const { mesh } of this.parts) {
        mesh.thinInstanceCount = 1;
        mesh.thinInstancePartialBufferUpdate("matrix", new Float32Array(16), 0);
      }
    }
    this.show();
  }

  private show(): void {
    for (const { mesh, wood, leaves } of this.parts) {
      const share = this.forced ? 1 : this.leafShare;
      const drawn = wood + Math.round((leaves / 6) * share) * 6;
      setDrawnCorners(mesh, drawn);
      mesh.setEnabled(drawn > 0 && (this.count > 0 || this.forced));
    }
  }

  private grow(): void {
    this.room *= 2;
    const [places, tints] = [this.places, this.tints];
    this.places = new Float32Array(this.room * 16);
    this.tints = new Float32Array(this.room * 4);
    this.places.set(places);
    this.tints.set(tints);
    this.handOver();
  }

  private handOver(): void {
    for (const { mesh } of this.parts) {
      setInstances(mesh, "matrix", this.places);
      setInstances(mesh, "color", this.tints);
    }
  }
}
