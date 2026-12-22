import type { Camera } from "@babylonjs/core/Cameras/camera";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import {
  publishStats,
  readStats,
  setWorldMap,
  subscribeToCommands,
  subscribeToStats,
} from "../../ui/bridge";
import { boarDens } from "../creatures/boarDens";
import { wildDens } from "../creatures/wildDens";
import type { Terrain } from "../terrain/Terrain";
import { paintInSlices } from "./paintInSlices";
import { paintWorldMap } from "./paintWorldMap";

/**
 * Paints the world map ahead of time, in idle moments once the loading screen
 * has gone, and answers the UI's "open-map".
 *
 * The answer is only where the player is standing and facing, said at once:
 * the map opens centred on it. The world is paused while the map is open, so
 * once is enough. Opened before the picture is finished, the rest is hurried
 * and the UI shows it when it comes.
 */
export function serveWorldMap(terrain: Terrain, bean: AbstractMesh, camera: Camera): () => void {
  let awaited = false;
  void loaded()
    .then(() => paintAhead(terrain, () => awaited))
    .then(setWorldMap);
  return subscribeToCommands((command) => {
    if (command.type !== "open-map") return;
    awaited = true;
    // Which way the camera faces, flattened: 0 is north, a quarter turn is east.
    const facing = camera.getDirection(Vector3.Forward());
    const yaw = Math.atan2(facing.x, facing.z);
    publishStats({ playerPose: { x: bean.position.x, z: bean.position.z, yaw } });
  });
}

/**
 * On a bigger world the map waits for the coarse ground, which is grown just
 * after the world loads, and for the dens found on it.
 */
async function paintAhead(terrain: Terrain, awaited: () => boolean) {
  const [coarse, wild] = await Promise.all([terrain.grid.coarse, wildDens(terrain)]);
  return paintInSlices(paintWorldMap(terrain, coarse, [...boarDens(terrain), ...wild]), awaited);
}

/** Settles when the loading screen goes. */
function loaded(): Promise<void> {
  return new Promise((resolve) => {
    const stop = subscribeToStats(() => {
      if (!readStats().loading.done) return;
      stop();
      resolve();
    });
  });
}
