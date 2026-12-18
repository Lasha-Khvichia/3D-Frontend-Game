import type { Camera } from "@babylonjs/core/Cameras/camera";
import type { Scene } from "@babylonjs/core/scene";
import { publishStats } from "../ui/bridge";

/** The mini-map, which shows in first person only. */
export type MiniMapView = { setShown(shown: boolean): void };

/** Swaps between the player's eyes and the fly camera that looks round the world. */
export class CameraSwitcher {
  private firstPerson = true;

  constructor(
    private readonly scene: Scene,
    private readonly playerCamera: Camera,
    private readonly flyCamera: Camera,
    private readonly miniMap: MiniMapView,
  ) {
    this.apply();
  }

  get isFirstPerson(): boolean {
    return this.firstPerson;
  }

  /**
   * Draws the next frame through `camera` instead of the eyes, then goes back,
   * changing nothing else. For building a camera's pipelines while the game
   * loads, behind the menu.
   */
  drawOnceThrough(camera: Camera): void {
    this.scene.activeCameras = [camera];
    this.scene.activeCamera = camera;
    this.scene.onAfterRenderObservable.addOnce(() => this.apply());
  }

  toggle(): void {
    this.firstPerson = !this.firstPerson;
    this.apply();
  }

  private apply(): void {
    if (this.firstPerson) {
      // The mini-map is not a camera on this list: it draws into its own
      // picture, 20 times a second, laid into the corner of every frame.
      this.scene.activeCameras = [this.playerCamera];
      this.scene.activeCamera = this.playerCamera;
    } else {
      this.scene.activeCameras = [this.flyCamera];
      this.scene.activeCamera = this.flyCamera;
    }
    this.miniMap.setShown(this.firstPerson);
    // Changes only on a key press, so a React render here costs nothing.
    publishStats({ firstPerson: this.firstPerson });
  }
}
