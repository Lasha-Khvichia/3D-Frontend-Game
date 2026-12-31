import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Frustum } from "@babylonjs/core/Maths/math.frustum";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { smoothStep } from "../blend";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import type { Material } from "@babylonjs/core/Materials/material";
import type { TreeSpeciesName } from "../trees/treeSpecies";
import { createTreeMesh } from "./createTreeMesh";
import { TIERS, type Tier, type TreeModel } from "./forestModels";
import { FOREST_SHAPES } from "./forestShapes";
import { SPANS } from "./pictureSpans";
import type { ForestTree } from "./plantPlot";
import { TreeBatch } from "./TreeBatch";
import type { TreeReach } from "./treeTiers";

/** The view may move this far, and turn by this cosine (2.5 degrees), before the trees in it are chosen again. */
const MOVED = 0.35;
const TURNED = 0.99905;
/** Metres round a tree counted as the tree: what that much moving and turning can uncover at 60 m. */
const SLACK = 3.5;

const FORWARD = Vector3.Forward();

/**
 * The forests' trees near the eye, drawn as trees: two levels of detail by
 * distance, and only those in view.
 *
 * Babylon can only tell whether a whole mesh is in view, and one mesh here is
 * every tree of a shape, on every side. So the trees are chosen here, whenever
 * the view has moved a little: two thirds of them are usually behind the eye.
 */
export class NearTrees {
  private readonly batches: Record<Tier, TreeBatch>[];
  private readonly planes = Array.from({ length: 6 }, () => new Plane(0, 0, 0, 0));
  private readonly lastAt = new Vector3(Infinity, 0, 0);
  private readonly lastFacing = new Vector3();
  private readonly facing = new Vector3();
  private readonly middle = new Vector3();
  private lastView = 0;

  constructor(
    scene: Scene,
    models: readonly TreeModel[],
    barkOf: (species: TreeSpeciesName, tier: Tier) => Material,
    leavesOf: (species: TreeSpeciesName) => Material,
  ) {
    this.batches = models.map((model, index) => {
      const { name, wears } = FOREST_SHAPES[index]!;
      const batch = (tier: Tier): TreeBatch => {
        const { wood, leaves } = model[tier];
        const id = `forest-${name}-${tier}`;
        const [bark, leaf] = [barkOf(wears, tier), leavesOf(wears)];
        const woodMesh = createTreeMesh(scene, `${id}-wood`, wood, bark, FINE_DETAIL_LAYER);
        const leafMesh = createTreeMesh(scene, `${id}-leaves`, leaves, leaf, FINE_DETAIL_LAYER);
        for (const mesh of [woodMesh, leafMesh]) mesh.receiveShadows = true;
        return new TreeBatch([
          { mesh: woodMesh, wood: wood.indices!.length, leaves: 0 },
          { mesh: leafMesh, wood: 0, leaves: leaves.indices!.length },
        ]);
      };
      return { close: batch("close"), mid: batch("mid") };
    });
  }

  get meshes(): Mesh[] {
    return this.eachBatch().flatMap((batch) => batch.meshes);
  }

  /** The trees have changed, or how far they are drawn: choose again on the next frame. */
  chooseAgain(): void {
    this.lastAt.x = Infinity;
  }

  /** Once per drawn frame, after the camera has been placed. */
  present(
    camera: Camera,
    treesNear: (eye: Vector3) => readonly ForestTree[],
    reach: TreeReach,
  ): void {
    const eye = camera.globalPosition;
    camera.getDirectionToRef(FORWARD, this.facing);
    const still =
      Vector3.Distance(eye, this.lastAt) < MOVED &&
      Vector3.Dot(this.facing, this.lastFacing) > TURNED &&
      Math.abs(camera.fov - this.lastView) < 0.01;
    if (still) return;
    this.lastAt.copyFrom(eye);
    this.lastFacing.copyFrom(this.facing);
    this.lastView = camera.fov;
    Frustum.GetPlanesToRef(camera.getTransformationMatrix(), this.planes);

    for (const batch of this.eachBatch()) batch.begin();
    for (const tree of treesNear(eye)) {
      const away = Math.hypot(tree.x - eye.x, tree.y - eye.y, tree.z - eye.z);
      if (away >= reach.mid || !this.inView(tree)) continue;
      const { bush } = FOREST_SHAPES[tree.shape]!;
      const size = bush ? tree.size * (1 - smoothStep(...reach.bush, away)) : tree.size;
      if (size <= 0.02) continue;
      const tier = away < reach.close ? "close" : "mid";
      this.batches[tree.shape]![tier].add(tree, size);
    }
    for (const batch of this.eachBatch()) batch.end();
  }

  /** `shares` is how many of its leafy twigs each shape is drawn with. */
  setTwigShares(shares: readonly number[]): void {
    this.batches.forEach((tiers, shape) => {
      for (const tier of TIERS) tiers[tier].setLeafShare(shares[shape]!);
    });
  }

  drawForLoading(on: boolean): void {
    for (const batch of this.eachBatch()) batch.force(on);
  }

  private inView({ x, y, z, size, shape }: ForestTree): boolean {
    const radius = SPANS[shape]! * size * 0.5;
    this.middle.set(x, y + radius * 0.88, z);
    const reach = radius + SLACK;
    return this.planes.every((plane) => plane.dotCoordinate(this.middle) > -reach);
  }

  private eachBatch(): TreeBatch[] {
    return this.batches.flatMap((tiers) => TIERS.map((tier) => tiers[tier]));
  }
}
