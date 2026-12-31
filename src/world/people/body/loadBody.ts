import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { boneShares, fetchModel, levelGeometry } from "../../models/loadModel";
import { jointIndex, type JointName } from "./joints";

/** How finely he is drawn: under your nose, across the street, and down the road. */
export const LEVELS = ["near", "mid", "far"] as const;
export type Level = (typeof LEVELS)[number];

/**
 * One thing he wears or is. Each is a mesh of its own, so that clothes can come
 * off one at a time; under them there is always the linen.
 */
export type Layer =
  | "skin"
  | "feet"
  | "linen"
  | "hose"
  | "breeches"
  | "doublet"
  | "jerkin"
  | "shoes"
  | "hat"
  | "hair"
  | "hairUnderHat"
  | "beard"
  | "brows";

/** Every layer at every level, under names like `near-jerkin`. */
export type Body = ReadonlyMap<string, VertexData>;

/** Fetches a body made by `tools/blender/villager/`, its points tied to the bones in `JOINTS`. */
export async function loadBody(path: string): Promise<Body> {
  const file = await fetchModel(path);
  const { nodes, skins } = file.json;
  const joints = skins?.[0]?.joints;
  if (!joints) throw new Error(`${path} has no bones`);
  // The file lists its bones in an order of its own.
  const ours = joints.map((node) => jointIndex(nodes[node]!.name as JointName));
  const body = new Map<string, VertexData>();
  for (const { name, mesh } of nodes) {
    if (mesh === undefined) continue;
    const shape = levelGeometry(file, mesh);
    const { bones, shares } = boneShares(file, mesh);
    shape.matricesIndices = Float32Array.from(bones, (bone) => ours[bone]!);
    shape.matricesWeights = shares;
    body.set(name, shape);
  }
  return body;
}
