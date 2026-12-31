import type { Material } from "@babylonjs/core/Materials/material";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

/** A mesh for the forests' trees to be copies of. Its copies stand all round, so it is never tested against the view. */
export function createTreeMesh(
  scene: Scene,
  name: string,
  tree: VertexData,
  material: Material,
  layerMask: number,
): Mesh {
  const mesh = new Mesh(name, scene);
  tree.applyToMesh(mesh);
  mesh.material = material;
  mesh.layerMask = layerMask;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.doNotSyncBoundingInfo = true;
  mesh.freezeWorldMatrix();
  return mesh;
}
