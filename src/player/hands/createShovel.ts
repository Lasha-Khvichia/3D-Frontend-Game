import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";

/** Metres: the shaft, and the wooden blade with its iron edge. */
const SHAFT_LONG = 1.1;
const SHAFT_THICK = 0.032;
const BLADE = { wide: 0.42, long: 0.38, thick: 0.014 } as const;
/** Radians the blade lifts out of the shaft's line, so a load lies level. */
const LIFT = 0.22;
/** Where the middle of a load lies on the blade, in the shovel's own space. */
export const LOAD_PLACE = { y: -SHAFT_LONG / 2 - BLADE.long * 0.52, z: 0.055 } as const;

type Triple = readonly [number, number, number];
type Part = { readonly name: string; readonly at: Triple; readonly size: Triple };

/**
 * A snow shovel: an ash shaft with a grip across its end, a broad wooden
 * blade turned up at both sides, and an iron strip along its cutting edge.
 *
 * Built from Babylon's own boxes and cylinders and merged into two meshes'
 * worth of material, like the hoe.
 */
export function createShovel(scene: Scene): Mesh {
  const wood = new StandardMaterial("shovel-wood", scene);
  wood.diffuseColor = new Color3(0.47, 0.34, 0.2);
  wood.specularColor = new Color3(0.06, 0.05, 0.04);
  const iron = new StandardMaterial("shovel-iron", scene);
  iron.diffuseColor = new Color3(0.27, 0.27, 0.3);
  iron.specularColor = new Color3(0.3, 0.3, 0.32);

  const round = (name: string, height: number, diameter: number, material: StandardMaterial) => {
    const mesh = CreateCylinder(name, { height, diameter, tessellation: 10 }, scene);
    mesh.material = material;
    return mesh;
  };
  const shaft = round("shaft", SHAFT_LONG, SHAFT_THICK, wood);
  const grip = round("grip", 0.13, SHAFT_THICK * 1.05, wood);
  grip.position.y = SHAFT_LONG / 2;
  grip.rotation.z = Math.PI / 2;
  const socket = round("socket", 0.12, SHAFT_THICK * 1.4, iron);
  socket.position.y = -SHAFT_LONG / 2 + 0.03;

  const { wide, long, thick } = BLADE;
  const middle = -SHAFT_LONG / 2 - long / 2;
  const boards: Part[] = [
    { name: "blade", at: [0, middle, 0], size: [wide, long, thick] },
    { name: "left-lip", at: [-wide / 2, middle, 0.02], size: [thick, long, 0.05] },
    { name: "right-lip", at: [wide / 2, middle, 0.02], size: [thick, long, 0.05] },
    { name: "back-lip", at: [0, middle + long / 2, 0.02], size: [wide, thick, 0.05] },
    { name: "edge", at: [0, middle - long / 2, 0], size: [wide + thick, 0.035, thick * 1.3] },
  ];
  const blade = boards.map(({ name, at, size }) => {
    const [width, height, depth] = size;
    const mesh = CreateBox(name, { width, height, depth }, scene);
    mesh.position.set(...at);
    mesh.material = name === "edge" ? iron : wood;
    return mesh;
  });
  for (const board of blade) turnAboutSocket(board);

  const parts = [shaft, grip, socket, ...blade];
  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
  if (!merged) throw new Error("the shovel would not merge");
  merged.name = "shovel";
  // Merged meshes come back frozen, and this one hangs off a moving camera.
  merged.unfreezeWorldMatrix();
  return merged;
}

/** Tips a board of the blade up about the end of the shaft. */
function turnAboutSocket(board: Mesh): void {
  const down = board.position.y + SHAFT_LONG / 2;
  const out = board.position.z;
  board.position.y = -SHAFT_LONG / 2 + down * Math.cos(LIFT) - out * Math.sin(LIFT);
  board.position.z = -down * Math.sin(LIFT) + out * Math.cos(LIFT);
  board.rotation.x = -LIFT;
}
