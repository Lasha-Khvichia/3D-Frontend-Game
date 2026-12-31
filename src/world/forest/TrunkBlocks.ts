import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { createRockCollider } from "../rocks/createRockCollider";
import { FOREST_SHAPES } from "./forestShapes";
import type { ForestTree } from "./plantPlot";

/** Trunks that can be bumped into at once: more than ever stand within `REACH` of anybody. */
const BLOCKS = 32;
const REACH = 11;
/** Metres the player goes before the blocks are moved. Much less than the reach, and more than a broom's step. */
const MOVED = 1.5;
const SIDES = 8;
/** An eight-sided block's flats lie inside its corners: this puts them on the bark. */
const ROUND = 1 / Math.cos(Math.PI / SIDES);
/** Metres a block goes on under the ground. */
const BELOW = 0.6;

/**
 * What makes the forests' trunks solid: a few invisible upright blocks, moved
 * to whichever trunks stand nearest the player.
 *
 * A forest has tens of thousands of trees, and Babylon asks every solid mesh in
 * the world about every move. A block is a stone's (`createRockCollider`):
 * plumb sides, and no material, so nobody is ever shut in one. Bushes have
 * none, and are walked through.
 */
export class TrunkBlocks {
  private readonly blocks: Mesh[];
  private laidAt = { x: Infinity, z: 0 };

  constructor(scene: Scene) {
    const outline = Array.from({ length: SIDES }, (_, side): [number, number] => {
      const angle = (side / SIDES) * Math.PI * 2;
      return [Math.sin(angle) * ROUND, Math.cos(angle) * ROUND];
    });
    this.blocks = Array.from({ length: BLOCKS }, (_, index) => {
      const block = createRockCollider(scene, `trunk-block-${index}`, outline, [0, 0], 0, 1);
      block.unfreezeWorldMatrix();
      block.setEnabled(false);
      return block;
    });
  }

  layAgain(): void {
    this.laidAt.x = Infinity;
  }

  update(player: Vector3, trees: readonly ForestTree[]): void {
    if (Math.hypot(player.x - this.laidAt.x, player.z - this.laidAt.z) < MOVED) return;
    this.laidAt = { x: player.x, z: player.z };
    let used = 0;
    for (const tree of trees) {
      if (used === BLOCKS) break;
      const { bush, trunkRadius, trunkTo } = FOREST_SHAPES[tree.shape]!;
      if (bush || Math.hypot(tree.x - player.x, tree.z - player.z) > REACH) continue;
      const block = this.blocks[used]!;
      used += 1;
      block.position.set(tree.x, tree.y - BELOW, tree.z);
      const radius = trunkRadius * tree.size;
      block.scaling.set(radius, trunkTo * tree.size + BELOW, radius);
      block.setEnabled(true);
      // The solver reads the matrix, and the next move comes before the next frame.
      block.computeWorldMatrix(true);
    }
    for (const block of this.blocks.slice(used)) block.setEnabled(false);
  }
}
