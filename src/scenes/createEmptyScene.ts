// Registers the collision coordinator that moveWithCollisions needs.
import "@babylonjs/core/Collisions/collisionCoordinator";
import { Scene } from "@babylonjs/core/scene";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { applyDistanceFog, VIEW_DISTANCE_METRES } from "../world/distanceFog";

/** DayNightCycle looks the ambient fill light up by this name. */
export const AMBIENT_LIGHT_NAME = "ambient-light";

/** attachPlayer looks the fly camera up by this name. */
export const FLY_CAMERA_NAME = "fly-camera";

/**
 * A scene with no game content. It holds only what Babylon needs to render at
 * all: an active camera and one light. Meshes, materials and systems go in
 * their own scene factories.
 */
export function createEmptyScene(engine: AbstractEngine): Scene {
  const scene = new Scene(engine);
  scene.collisionsEnabled = true;
  // Babylon otherwise casts a ray into the scene on every mouse move, to know
  // what is under the pointer — up to a thousand times a second with a gaming
  // mouse. Nothing here asks: the pointer is locked, and picking is by ray.
  scene.skipPointerMovePicking = true;
  scene.clearColor = new Color4(0.05, 0.06, 0.09, 1);
  applyDistanceFog(scene);

  // The first camera made is the one Babylon draws with until the player's
  // eyes take over. It has no controls of its own: `FlyCamera` moves it.
  const camera = new TargetCamera(FLY_CAMERA_NAME, new Vector3(0, 8, -12), scene);
  camera.minZ = 0.1;
  camera.maxZ = VIEW_DISTANCE_METRES;

  const ambientLight = new HemisphericLight(AMBIENT_LIGHT_NAME, new Vector3(0, 1, 0), scene);
  ambientLight.intensity = 0.9;

  return scene;
}
