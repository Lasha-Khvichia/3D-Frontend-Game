import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Scene } from "@babylonjs/core/scene";
import type { ShadowRegistry } from "../trees/ShadowRegistry";
import { createTreeMesh } from "./createTreeMesh";
import type { TreeModel, TreeParts } from "./forestModels";
import { FOREST_SHAPES } from "./forestShapes";
import { SOLID_UV } from "./leafSheet";
import type { ForestTree } from "./plantPlot";
import { TreeBatch } from "./TreeBatch";

/** On no camera's layer: a shadow map draws its own list whatever the layer. */
const NO_VIEW = 0;
/** Metres the player goes before the trees that cast are chosen again. */
const MOVED = 2;
/** The Far shadows reach 150 m, but so many crowns drawn into three maps cost more than their shade is worth. */
const FURTHEST = 48;

/**
 * What the forests' trees cast. The shadow maps need every tree round the
 * player, those behind the eye too, which `NearTrees` leaves out; and a crown's
 * shade does not show how finely it was drawn. So the shadows are cast by
 * copies of their own, in the coarsest detail, that nothing else ever draws.
 */
export class TreeShadows {
  private readonly batches: TreeBatch[];
  private range = 32;
  private chosenAt = { x: Infinity, z: 0 };

  constructor(
    scene: Scene,
    models: readonly TreeModel[],
    cutBy: Material,
    shadows: ShadowRegistry,
  ) {
    this.batches = models.map(({ mid }, index) => {
      const { name } = FOREST_SHAPES[index]!;
      const mesh = createTreeMesh(scene, `forest-${name}-shadow`, joined(mid), cutBy, NO_VIEW);
      shadows.addShadowCaster(mesh);
      const [wood, leaves] = [mid.wood.indices!.length, mid.leaves.indices!.length];
      return new TreeBatch([{ mesh, wood, leaves }]);
    });
  }

  setRange(metres: number): void {
    this.range = Math.min(metres, FURTHEST);
    this.chooseAgain();
  }

  chooseAgain(): void {
    this.chosenAt.x = Infinity;
  }

  update(eye: Vector3, trees: readonly ForestTree[]): void {
    if (Math.hypot(eye.x - this.chosenAt.x, eye.z - this.chosenAt.z) < MOVED) return;
    this.chosenAt = { x: eye.x, z: eye.z };
    for (const batch of this.batches) batch.begin();
    for (const tree of trees) {
      if (Math.hypot(tree.x - eye.x, tree.z - eye.z) < this.range)
        this.batches[tree.shape]!.add(tree, tree.size);
    }
    for (const batch of this.batches) batch.end();
  }

  setLeafShares(shares: readonly number[]): void {
    this.batches.forEach((batch, shape) => batch.setLeafShare(shares[shape]!));
  }

  drawForLoading(on: boolean): void {
    for (const batch of this.batches) batch.force(on);
  }
}

/** Wood and leaves as one, the wood's triangles first. The wood reads a solid point of the leaf sheet. */
function joined({ wood, leaves }: TreeParts): VertexData {
  const points = wood.positions!.length / 3;
  const both = uncoloured(wood);
  both.uvs = Float32Array.from({ length: points * 2 }, (_, at) => SOLID_UV[at % 2]!);
  return both.merge(uncoloured(leaves), true);
}

/** A copy without the crown's own shade, which no shadow shows. */
function uncoloured({ positions, normals, indices, uvs }: VertexData): VertexData {
  const copy = new VertexData();
  copy.positions = positions!.slice();
  copy.normals = normals!.slice();
  copy.indices = Uint32Array.from(indices!);
  copy.uvs = uvs!.slice();
  return copy;
}
