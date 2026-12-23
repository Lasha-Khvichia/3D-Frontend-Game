import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateTube } from "@babylonjs/core/Meshes/Builders/tubeBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { createSeededRandom } from "../../world/houses/seededRandom";
import { handMaterial } from "../hands/handMaterial";
import { mergeHeld } from "../hands/mergeHeld";

/** Metres along the broom from the rider: the nose of the handle, and where the twigs are tied on. */
export const NOSE = { y: 0.115, z: 1.28 } as const;
const TIED_AT = -0.5;
const TWIGS = 42;
const TWIG_LONG = 0.78;
/** The handle's bends: an ash branch, not a turned pole. */
const HANDLE = [
  [0, -0.02, -0.78],
  [0.006, 0, -0.45],
  [-0.008, 0.008, -0.1],
  [-0.014, 0.004, 0.25],
  [0, 0.022, 0.6],
  [0.016, 0.062, 0.95],
  [0.008, NOSE.y, NOSE.z],
] as const;

/** Lays an upright cylinder along the broom, its top forward. */
const LYING = Matrix.RotationX(Math.PI / 2);

/**
 * A besom: birch twigs tied with willow on a crooked ash branch, with leather
 * wound round it where the hands go. It lies along z with its nose forward,
 * and the rider sits at its middle. Built from Babylon's own shapes and
 * merged, like every tool.
 */
export function createBroom(scene: Scene, name: string): Mesh {
  const ash = handMaterial(scene, `${name}-ash`, [0.43, 0.32, 0.2]);
  const birch = handMaterial(scene, `${name}-birch`, [0.27, 0.17, 0.1], 0.02);
  const willow = handMaterial(scene, `${name}-willow`, [0.58, 0.44, 0.24]);
  const leather = handMaterial(scene, `${name}-leather`, [0.2, 0.1, 0.06], 0.08);
  const random = createSeededRandom(7411);

  const path = HANDLE.map(([x, y, z]) => new Vector3(x, y, z));
  const radiusFunction = (i: number): number => 0.0195 - 0.0012 * i;
  const handle = CreateTube(
    "handle",
    { path, radiusFunction, tessellation: 10, cap: 3, updatable: false },
    scene,
  );
  handle.material = ash;

  const parts: Mesh[] = [handle];
  /** A rod lying along the broom, `thick` at its front end and `thin` at its back. */
  const lay = (long: number, thick: number, thin: number, sides: number): Mesh => {
    const size = { height: long, diameterBottom: thin, diameterTop: thick, tessellation: sides };
    const rod = CreateCylinder("rod", size, scene);
    rod.bakeTransformIntoVertices(LYING);
    parts.push(rod);
    return rod;
  };
  for (let i = 0; i < TWIGS; i += 1) {
    // Spread evenly over the bundle by the golden angle, then a little out of line.
    const share = Math.sqrt((i + 0.5) / TWIGS);
    const round = i * 2.39996 + random() * 0.5;
    const long = TWIG_LONG * (1.08 - 0.22 * share + 0.14 * random());
    const twig = lay(long, 0.013, 0.004, 4);
    const [away, tip] = [0.045 * share, 0.03 + 0.2 * share * (0.7 + 0.5 * random())];
    const [sin, cos] = [Math.sin(round), Math.cos(round)];
    const back = long / 2;
    twig.position.set(
      sin * (away + Math.sin(tip) * back),
      cos * (away + Math.sin(tip) * back) - 0.01,
      TIED_AT - Math.cos(tip) * back,
    );
    // The rod's back end leans out along (sin, cos).
    twig.rotation.set(Math.sin(tip) * cos, -Math.sin(tip) * sin, 0);
    twig.material = birch;
  }
  for (const [z, wide] of [
    [TIED_AT - 0.03, 0.118],
    [TIED_AT - 0.1, 0.128],
    [TIED_AT - 0.17, 0.142],
  ] as const) {
    const tie = lay(0.022, wide, wide * 1.03, 12);
    tie.position.set(0, -0.01, z);
    tie.material = willow;
  }
  for (let i = 0; i < 9; i += 1) {
    const turn = lay(0.019, 0.043, 0.043, 10);
    turn.position.set(-0.012 + 0.0016 * i, 0.005 + 0.0021 * i, 0.27 + 0.021 * i);
    turn.material = leather;
  }
  return mergeHeld(name, parts);
}
