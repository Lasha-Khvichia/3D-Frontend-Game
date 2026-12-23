import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateLathe } from "@babylonjs/core/Meshes/Builders/latheBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { handMaterial } from "./handMaterial";
import { mergeHeld } from "./mergeHeld";

/** Metres: how tall, and the radius at the foot and at the lip. */
const TALL = 0.26;
const FOOT = 0.1;
const LIP = 0.13;
const STAVE = 0.012;

export type HeldBucket = {
  readonly mesh: Mesh;
  /** The water in it: raised and lowered by how much is left. */
  readonly water: Mesh;
};

/** A staved bucket with two iron hoops and a bail, hanging from its handle. */
export function createBucket(scene: Scene): HeldBucket {
  const wood = handMaterial(scene, "bucket-wood", [0.4, 0.27, 0.15]);
  const iron = handMaterial(scene, "bucket-iron", [0.22, 0.22, 0.24], 0.25);
  // Out over the foot, up the outside, over the lip and down the inside.
  const shape = [
    new Vector3(0, 0, 0),
    new Vector3(FOOT, 0, 0),
    new Vector3(LIP, TALL, 0),
    new Vector3(LIP - STAVE, TALL, 0),
    new Vector3(FOOT - STAVE, STAVE, 0),
    new Vector3(0, STAVE, 0),
  ];
  const staves = CreateLathe("bucket-staves", { shape, tessellation: 18, closed: true }, scene);
  staves.convertToFlatShadedMesh();
  staves.material = wood;
  const hoops = [0.2, 0.78].map((share) => {
    const radius = FOOT + (LIP - FOOT) * share + 0.002;
    const hoop = CreateCylinder(
      "bucket-hoop",
      {
        height: 0.02,
        diameterBottom: radius * 2,
        diameterTop: radius * 2 + 0.003,
        tessellation: 18,
      },
      scene,
    );
    hoop.position.y = TALL * share;
    hoop.material = iron;
    return hoop;
  });
  const bail = CreateTube(
    "bucket-bail",
    {
      path: Array.from({ length: 13 }, (_, step) => {
        const angle = (step / 12) * Math.PI;
        return new Vector3(Math.cos(angle) * LIP, TALL + Math.sin(angle) * LIP * 1.15, 0);
      }),
      radius: 0.0045,
      tessellation: 6,
    },
    scene,
  );
  bail.material = iron;

  const mesh = mergeHeld("bucket", [staves, ...hoops, bail]);
  const water = CreateCylinder(
    "bucket-water",
    { height: 0.02, diameter: 1, tessellation: 18 },
    scene,
  );
  water.material = handMaterial(scene, "bucket-water", [0.1, 0.2, 0.25], 0.5);
  water.parent = mesh;
  return { mesh, water };
}

/**
 * Puts the water at the height a share of a full bucket stands at, as wide as
 * the bucket is there. Scaled the same on every side: stretched on two of
 * them it needs a shader of its own, and the first bucket froze the game.
 */
export function fillTo(water: Mesh, share: number): void {
  water.setEnabled(share > 0);
  const height = 0.25 + 0.62 * share;
  const across = (FOOT + (LIP - FOOT) * height - STAVE) * 2;
  water.position.y = TALL * height;
  water.scaling.setAll(across);
}
