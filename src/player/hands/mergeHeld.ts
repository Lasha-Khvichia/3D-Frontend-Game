import { Mesh } from "@babylonjs/core/Meshes/mesh";

/**
 * Joins the parts of something held into one mesh, a material each. A merged
 * mesh comes back with its world matrix frozen, and this one hangs off a
 * camera that moves every frame, so it is thawed.
 */
export function mergeHeld(name: string, parts: Mesh[]): Mesh {
  const merged = Mesh.MergeMeshes(parts, true, true, undefined, false, true);
  if (!merged) throw new Error(`the ${name} would not merge`);
  merged.name = name;
  merged.unfreezeWorldMatrix();
  return merged;
}
