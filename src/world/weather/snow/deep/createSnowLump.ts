import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { CreateIcoSphere } from "@babylonjs/core/Meshes/Builders/icoSphereBuilder";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { lump } from "./bootPrint";

/** The share of its width a full lump is high, and how uneven it is. */
const HEAPED = 0.8;
const UNEVEN = 0.45;

/**
 * A shovelful of snow, one metre across until it is scaled: a broken lump
 * with a flat underside, as it lies on the blade. Fewer `subdivisions` do for
 * a piece the size of a thumb.
 */
export function createSnowLump(scene: Scene, name: string, subdivisions = 5): Mesh {
  const mesh = CreateIcoSphere(
    name,
    { radius: 0.5, subdivisions, flat: false, updatable: true },
    scene,
  );
  const positions = mesh.getVerticesData(VertexBuffer.PositionKind)!;
  for (let at = 0; at < positions.length; at += 3) {
    const [x, y, z] = [positions[at]!, positions[at + 1]!, positions[at + 2]!];
    // By direction, so corners at the same place move alike and no seam opens.
    const rough = lump(x * 0.34 + y * 0.21, z * 0.34 - y * 0.17);
    const fine = lump(x * 0.9 + 3, z * 0.9 + y * 0.6);
    const swell = 1 - UNEVEN * 0.5 + UNEVEN * (0.7 * rough + 0.3 * fine);
    positions[at] = x * swell;
    positions[at + 1] = Math.max(y * swell * HEAPED, -0.06);
    positions[at + 2] = z * swell;
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, mesh.getIndices()!, normals);
  roundOff(positions, normals);
  mesh.updateVerticesData(VertexBuffer.PositionKind, positions);
  mesh.updateVerticesData(VertexBuffer.NormalKind, normals);
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = new Color3(0.98, 0.99, 1);
  material.specularColor = Color3.Black();
  mesh.material = material;
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  return mesh;
}

/** One normal for every corner at the same place: the ball comes with one a face, and showed every facet. */
function roundOff(positions: ArrayLike<number>, normals: number[]): void {
  const sums = new Map<string, [number, number, number]>();
  const place = (at: number): string =>
    [0, 1, 2].map((axis) => Math.round(positions[at + axis]! * 1000)).join();
  for (let at = 0; at < normals.length; at += 3) {
    const sum = sums.get(place(at)) ?? [0, 0, 0];
    for (const axis of [0, 1, 2] as const) sum[axis] += normals[at + axis]!;
    sums.set(place(at), sum);
  }
  for (let at = 0; at < normals.length; at += 3) {
    const sum = sums.get(place(at))!;
    const long = Math.hypot(...sum) || 1;
    for (const axis of [0, 1, 2] as const) normals[at + axis] = sum[axis] / long;
  }
}

/** How wide a lump of this many cubic metres is. */
export const lumpWidth = (volume: number): number => Math.cbrt(volume / 0.4);
