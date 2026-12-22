import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";

/** Metres to the first ring, and to the last: past the far plane, whose corners reach 2 km. */
const FIRST_RING = 0.8;
const LAST_RING = 2600;
/** How much farther each ring is than the one before. The shader needs it to know the gaps. */
export const RING_GAP = 0.05;
const SPOKES = 160;

/**
 * A flat disc for the sea, its rings close together near the middle and far
 * apart at the rim, so a wave near the eye and one at the horizon get about
 * the same detail on the screen. It follows the eye; the waves do not, since
 * the shader works them out from where each vertex stands in the world.
 */
export function createSeaDisc(name: string, scene: Scene): Mesh {
  const positions: number[] = [0, 0, 0];
  const indices: number[] = [];
  let rings = 0;
  for (let radius = FIRST_RING; radius < LAST_RING; radius *= 1 + RING_GAP) {
    for (let spoke = 0; spoke < SPOKES; spoke += 1) {
      const turn = (spoke / SPOKES) * Math.PI * 2;
      positions.push(Math.sin(turn) * radius, 0, Math.cos(turn) * radius);
    }
    rings += 1;
  }
  const at = (ring: number, spoke: number): number => 1 + ring * SPOKES + (spoke % SPOKES);
  for (let spoke = 0; spoke < SPOKES; spoke += 1) {
    indices.push(0, at(0, spoke), at(0, spoke + 1));
    for (let ring = 0; ring < rings - 1; ring += 1) {
      const near = at(ring, spoke);
      const nearNext = at(ring, spoke + 1);
      const far = at(ring + 1, spoke);
      const farNext = at(ring + 1, spoke + 1);
      indices.push(near, far, farNext, near, farNext, nearNext);
    }
  }
  const data = new VertexData();
  data.positions = positions;
  data.normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  data.indices = indices;
  const mesh = new Mesh(name, scene);
  data.applyToMesh(mesh);
  // The waves lift it out of its own flat bounds, and it is always round the eye.
  mesh.alwaysSelectAsActiveMesh = true;
  return mesh;
}
