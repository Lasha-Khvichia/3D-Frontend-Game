import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import type { Scene } from "@babylonjs/core/scene";
import { FLY_CAMERA_NAME } from "../scenes/createEmptyScene";
import { subscribeToCommands } from "../ui/bridge";
import { CameraSwitcher, type MiniMapView } from "./CameraSwitcher";
import { FlyCamera } from "./FlyCamera";
import { PlayerController } from "./PlayerController";
import { PlayerInput } from "./PlayerInput";
import { NO_ITEM_KEYS, takeItemKeys } from "./itemKeys";
import type { Player } from "./Player";
import { WheelSteps } from "./wheelSteps";
import { ClickPresses } from "./clickPresses";
import { reportPause } from "./reportPause";
import type { Ground } from "../world/terrain/Ground";

/** Key that takes the fly camera out, and puts it back. */
const TOGGLE_VIEW_KEY = "KeyC";
/** Held to lift the mini-map camera from behind you to straight overhead. */
const OVERHEAD_MAP_KEY = "KeyT";
/** Opens shutters and breaks ground; bars a door from inside, bolts a window. */
const OPEN_KEY = "KeyE";
const LOCK_KEY = "KeyF";
/** Onto the broom, and off it. */
const BROOM_KEY = "KeyB";

/**
 * Puts a player in the scene: the bean, its camera, the controls, and the key
 * that takes out the fly camera.
 */
export function attachPlayer(
  scene: Scene,
  canvas: HTMLCanvasElement,
  miniMap: MiniMapView,
  ground: Ground,
): Player {
  const flyCamera = scene.getCameraByName(FLY_CAMERA_NAME);
  if (!flyCamera) {
    throw new Error(`attachPlayer needs a camera named "${FLY_CAMERA_NAME}" in the scene`);
  }

  const input = new PlayerInput(canvas);
  const wheel = new WheelSteps(canvas);
  const clicks = new ClickPresses(canvas);
  const controller = new PlayerController(scene, input, ground);
  const fly = new FlyCamera(flyCamera as TargetCamera, ground, controller.camera);
  const switcher = new CameraSwitcher(scene, controller.camera, fly.camera, miniMap);

  // The eyes draw into the god rays' texture while the sun is near the view,
  // and the fly camera straight to the screen. On WebGPU every material needs
  // a pipeline for each, built the first time it is drawn: the first press of
  // C froze the game for 1.1 s building them. One frame through the fly camera
  // once the world is ready builds them behind the menu instead.
  scene.executeWhenReady(() => {
    if (!switcher.isFirstPerson) return;
    fly.begin();
    switcher.drawOnceThrough(fly.camera);
  });

  const publishPauseState = reportPause(input);

  const unsubscribeCommands = subscribeToCommands((command) => {
    // Must run inside the click that sent it, or the browser refuses the lock.
    if (command.type === "resume") input.requestPointerLock();
  });

  return {
    controller,
    wantsOverheadMap: () => input.isHeld(OVERHEAD_MAP_KEY),
    takeOpeningKeys: () => ({
      // Nothing is within arm's reach from the fly camera.
      open: switcher.isFirstPerson && input.consumePress(OPEN_KEY),
      lock: switcher.isFirstPerson && input.consumePress(LOCK_KEY),
    }),
    takeBroomKey: () => switcher.isFirstPerson && input.consumePress(BROOM_KEY),
    takeItemKeys: () =>
      switcher.isFirstPerson ? takeItemKeys(input, wheel, clicks) : NO_ITEM_KEYS,
    walkShare: () => (input.forward !== 0 || input.strafe !== 0 ? 1 : 0),
    update(fixedDeltaSeconds: number): void {
      if (input.consumePress(TOGGLE_VIEW_KEY)) {
        if (switcher.isFirstPerson) fly.begin();
        switcher.toggle();
        publishPauseState();
      }
      // The player stands still while the camera is out: the same keys fly it.
      if (switcher.isFirstPerson) controller.update(fixedDeltaSeconds);
      else fly.update(fixedDeltaSeconds, input, wheel.take(), controller.bean.position);
      input.endStep();
    },
    present(progress: number): void {
      if (switcher.isFirstPerson) controller.present(progress);
      else fly.present(progress, controller.takeTurn());
    },
    dispose(): void {
      unsubscribeCommands();
      input.dispose();
      wheel.dispose();
      clicks.dispose();
    },
  };
}
