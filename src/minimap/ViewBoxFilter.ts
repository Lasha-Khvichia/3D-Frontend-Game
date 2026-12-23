import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Frustum } from "@babylonjs/core/Maths/math.frustum";
import { Plane } from "@babylonjs/core/Maths/math.plane";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

/**
 * Which meshes a camera can see, for a render target to draw.
 *
 * A render target culls nothing by itself. Given the whole scene, the
 * mini-map's drew every mesh within the render distance — 144 to 263 draw
 * calls — where the camera it replaced, which culls, drew about 40.
 *
 * The list goes to the target through `getCustomRenderList`, never
 * `renderListPredicate`. The predicate empties the target's `renderList` and
 * fills it again, and Babylon marks every mesh in the scene light-dirty each
 * time that list goes from empty to full. Every material then rebuilt its
 * settings on its next draw: each frame with a new map picture took 24 ms
 * instead of 11, twenty times a second.
 */
export class ViewBoxFilter {
  private readonly planes = [0, 1, 2, 3, 4, 5].map(() => new Plane(0, 0, 0, 0));
  private readonly inView: AbstractMesh[] = [];
  /** Lets through what is outside the box too, for the loading frames. */
  everywhere = false;

  constructor(private readonly camera: Camera) {}

  /** Takes the camera's view box as it stands now. */
  update(): void {
    this.camera.getViewMatrix(true);
    this.camera.getProjectionMatrix(true);
    Frustum.GetPlanesToRef(this.camera.getTransformationMatrix(), this.planes);
  }

  /** For `RenderTargetTexture.getCustomRenderList`: the meshes the camera can see now. */
  readonly meshesInView = (): AbstractMesh[] => {
    this.inView.length = 0;
    for (const mesh of this.camera.getScene().meshes) {
      if (this.accepts(mesh)) this.inView.push(mesh);
    }
    return this.inView;
  };

  /** Shown, on the camera's layers, and in its box. */
  private accepts(mesh: AbstractMesh): boolean {
    return (
      mesh.isEnabled() &&
      mesh.isVisible &&
      (mesh.layerMask & this.camera.layerMask) !== 0 &&
      (this.everywhere || mesh.isInFrustum(this.planes))
    );
  }
}
