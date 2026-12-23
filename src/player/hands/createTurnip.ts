import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateLathe } from "@babylonjs/core/Meshes/Builders/latheBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { handMaterial } from "./handMaterial";
import { mergeHeld } from "./mergeHeld";

/** The root from its tail to where the purple begins, and on to its crown. */
const PALE = [
  [0.001, -0.13],
  [0.005, -0.09],
  [0.022, -0.062],
  [0.05, -0.035],
  [0.062, 0],
] as const;
const PURPLE = [
  [0.062, 0],
  [0.056, 0.026],
  [0.034, 0.045],
  [0, 0.05],
] as const;

/** A turnip, white below and purple above, with its leaves cut short. */
export function createTurnip(scene: Scene): Mesh {
  const turned = (name: string, outline: readonly (readonly [number, number])[]) =>
    CreateLathe(
      name,
      { shape: outline.map(([r, y]) => new Vector3(r, y, 0)), tessellation: 16, closed: true },
      scene,
    );
  const pale = turned("turnip-pale", PALE);
  pale.material = handMaterial(scene, "turnip-pale", [0.86, 0.82, 0.72], 0.08);
  const purple = turned("turnip-purple", PURPLE);
  purple.material = handMaterial(scene, "turnip-purple", [0.45, 0.13, 0.3], 0.08);
  const green = handMaterial(scene, "turnip-green", [0.35, 0.46, 0.17], 0.02);
  const stalks = Array.from({ length: 5 }, (_, index) => {
    const stalk = CreateCylinder(
      "turnip-stalk",
      { height: 0.06, diameterTop: 0.006, diameterBottom: 0.012, tessellation: 6 },
      scene,
    );
    const angle = (index / 5) * Math.PI * 2;
    stalk.position.set(Math.cos(angle) * 0.016, 0.07, Math.sin(angle) * 0.016);
    stalk.rotation.set(Math.sin(angle) * 0.35, 0, -Math.cos(angle) * 0.35);
    stalk.material = green;
    return stalk;
  });
  return mergeHeld("turnip", [pale, purple, ...stalks]);
}
