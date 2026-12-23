import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { handMaterial } from "./handMaterial";
import { mergeHeld } from "./mergeHeld";

/** Metres: the ash grip, and the round the blade is bent to. */
const GRIP = 0.15;
const BEND = 0.15;
const STEPS = 18;
/** Radians of that round the blade covers, from the grip to its point. */
const SWEEP = 3.7;

/** A sickle: a short ash grip and a long hooked blade, thinning to its point. */
export function createSickle(scene: Scene): Mesh {
  const grip = CreateCylinder(
    "sickle-grip",
    { height: GRIP, diameterTop: 0.026, diameterBottom: 0.032, tessellation: 10 },
    scene,
  );
  grip.position.y = -GRIP / 2;
  grip.material = handMaterial(scene, "sickle-wood", [0.42, 0.3, 0.18]);

  const path = Array.from({ length: STEPS + 1 }, (_, step) => {
    const angle = Math.PI - (step / STEPS) * SWEEP;
    // Up out of the grip, over and round, opening a little as it goes.
    const round = BEND * (1 + (step / STEPS) * 0.25);
    return new Vector3(BEND + Math.cos(angle) * round, 0.02 + Math.sin(angle) * round, 0);
  });
  // The tang, down inside the grip.
  path.unshift(new Vector3(0, -0.04, 0));
  const blade = CreateTube(
    "sickle-blade",
    {
      path,
      radiusFunction: (index) => 0.012 * (1 - (index / STEPS) ** 3) + 0.001,
      tessellation: 6,
    },
    scene,
  );
  // Beaten flat: a blade, not a wire.
  blade.scaling.z = 0.3;
  blade.material = handMaterial(scene, "sickle-iron", [0.32, 0.33, 0.36], 0.35);
  return mergeHeld("sickle", [grip, blade]);
}
