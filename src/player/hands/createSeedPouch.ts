import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateLathe } from "@babylonjs/core/Meshes/Builders/latheBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { handMaterial } from "./handMaterial";
import { mergeHeld } from "./mergeHeld";

/** The pouch from its foot to its frill, as radius and height in metres. */
const OUTLINE = [
  [0, 0],
  [0.045, 0.004],
  [0.066, 0.034],
  [0.064, 0.07],
  [0.038, 0.104],
  [0.028, 0.114],
  [0.05, 0.142],
  [0.042, 0.142],
  [0.018, 0.116],
  [0, 0.112],
] as const;

/** A linen pouch of seed tied at the neck: the same one whatever is in it. */
export function createSeedPouch(scene: Scene): Mesh {
  const shape = OUTLINE.map(([radius, height]) => new Vector3(radius, height, 0));
  const linen = CreateLathe("pouch-linen", { shape, tessellation: 14, closed: true }, scene);
  linen.material = handMaterial(scene, "pouch-linen", [0.58, 0.48, 0.33], 0.02);
  const cord = CreateCylinder(
    "pouch-cord",
    { height: 0.012, diameter: 0.064, tessellation: 12 },
    scene,
  );
  cord.position.y = 0.114;
  cord.material = handMaterial(scene, "pouch-cord", [0.3, 0.17, 0.09], 0.02);
  return mergeHeld("seed-pouch", [linen, cord]);
}
