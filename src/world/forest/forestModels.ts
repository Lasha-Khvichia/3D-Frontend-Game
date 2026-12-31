import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { loadModel } from "../models/loadModel";
import { FOREST_SHAPES } from "./forestShapes";

/**
 * How finely a tree is drawn, nearest first. Further off than the last it is a
 * picture. Two and not three: a level costs two draw calls for every shape in
 * view, which came to more than the triangles a third one saved.
 */
export const TIERS = ["close", "mid"] as const;
export type Tier = (typeof TIERS)[number];

/**
 * How far the light on leaves is turned towards the sky. Light comes through
 * leaves as well as onto them, which a surface lit from one side cannot show:
 * left as they lie, the undersides of a crown are black.
 */
const TO_THE_SKY = 0.55;

export type TreeParts = { readonly wood: VertexData; readonly leaves: VertexData };
/** One shape's meshes at each level of detail. */
export type TreeModel = Readonly<Record<Tier, TreeParts>>;

/** Every shape's meshes, in the order of `FOREST_SHAPES`, from the one file Blender wrote. */
export async function loadForestModels(): Promise<readonly TreeModel[]> {
  const meshes = await loadModel("models/trees.glb");
  const part = (name: string): VertexData => {
    const mesh = meshes.get(name);
    if (!mesh) throw new Error(`trees.glb has no ${name}`);
    return mesh;
  };
  return FOREST_SHAPES.map(({ name }) => {
    const tier = (level: Tier): TreeParts => ({
      wood: part(`${name}-${level}-wood`),
      leaves: lifted(part(`${name}-${level}-leaves`)),
    });
    return { close: tier("close"), mid: tier("mid") };
  });
}

function lifted(leaves: VertexData): VertexData {
  const normals = leaves.normals!;
  for (let at = 0; at < normals.length; at += 3) {
    const [x, y, z] = [normals[at]!, normals[at + 1]! + TO_THE_SKY, normals[at + 2]!];
    const length = Math.hypot(x, y, z) || 1;
    [normals[at], normals[at + 1], normals[at + 2]] = [x / length, y / length, z / length];
  }
  return leaves;
}
