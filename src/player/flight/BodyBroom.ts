import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { OWN_BODY_LAYER } from "../ownBodyLayer";
import type { BroomFlight } from "./BroomFlight";
import { createBroom } from "./createBroom";

/** Metres from the middle of the body down to the broom it sits on. */
const SEAT = 0.3;

/**
 * The broom under the player's body, as anything but their own eyes sees it:
 * the fly camera, the mini-map, and the sun, which throws its shadow on the
 * ground below.
 */
export class BodyBroom {
  readonly mesh: Mesh;

  constructor(
    scene: Scene,
    body: AbstractMesh,
    private readonly flight: BroomFlight,
  ) {
    this.mesh = createBroom(scene, "body-broom");
    this.mesh.parent = body;
    this.mesh.position.y = -SEAT;
    this.mesh.isPickable = false;
    this.mesh.layerMask = OWN_BODY_LAYER;
    this.mesh.setEnabled(false);
  }

  /** Every step, after the player has moved. */
  update(): void {
    const { isFlying, lean } = this.flight;
    this.mesh.setEnabled(isFlying);
    if (isFlying) this.mesh.rotation.set(lean.nose, 0, lean.roll);
  }
}
