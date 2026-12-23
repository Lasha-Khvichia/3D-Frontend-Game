import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import type { Scene } from "@babylonjs/core/scene";
import { show, type HandPlace } from "../hands/handPlaces";
import type { BroomLean } from "./BroomLean";
import { createBroom, NOSE } from "./createBroom";

/** Under the rider: below the eye, its nose out in front. */
const RIDDEN: HandPlace = {
  at: new Vector3(0, -0.58, 0.12),
  turn: new Vector3(-0.09, 0, 0),
  scale: 0.9,
};
/** Carried in the right hand, twigs up. */
const CARRIED: HandPlace = {
  at: new Vector3(0.34, -0.2, 0.95),
  turn: new Vector3(1.25, 0.5, 0.2),
  scale: 0.5,
};
/** Where a lantern hangs from the nose, in the broom's frame. */
export const FROM_THE_NOSE: HandPlace = {
  at: new Vector3(0, RIDDEN.at.y + NOSE.y - 0.06, RIDDEN.at.z + NOSE.z * RIDDEN.scale - 0.05),
  turn: new Vector3(0, 0.4, 0),
  scale: 0.5,
};
/** The broom leans this much further into a turn than the eyes do. */
const LEANS_MORE = 1.6;
const STILL = Vector3.Zero();

/**
 * The broom as its rider sees it: under them in flight, or in the hand.
 *
 * In flight it lies in a frame of its own, hung from the camera like the
 * waist and turned each drawn frame by how the broom lies less how the head
 * is tilted: look about and it stays where it is, dive and it dives.
 */
export class HeldBroom {
  readonly mesh: Mesh;
  /** The broom's own frame, for what hangs from it. */
  readonly node: TransformNode;

  constructor(
    scene: Scene,
    private readonly camera: TargetCamera,
  ) {
    this.node = new TransformNode("broom-frame", scene);
    this.node.parent = camera;
    this.mesh = createBroom(scene, "broom");
  }

  /** Every step: under the rider, in the hand, or away. */
  place(ridden: boolean, inHand: boolean, sway: Vector3): void {
    this.mesh.parent = ridden ? this.node : this.camera;
    if (ridden) show(this.mesh, RIDDEN, STILL);
    else show(this.mesh, inHand ? CARRIED : null, sway);
  }

  /** Once per drawn frame, after the camera has been turned. */
  present(progress: number, lean: BroomLean): void {
    const { rotation } = this.camera;
    this.node.rotation.x = lean.noseAt(progress) - rotation.x;
    this.node.rotation.z = lean.rollAt(progress) * LEANS_MORE - rotation.z;
  }
}
