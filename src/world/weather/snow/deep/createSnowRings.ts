import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { RINGS } from "./snowSizes";

/**
 * The flat sheet the standing snow is drawn from: square rings, corners as
 * close as the map's texels at the player's feet and 40 cm apart at the edge, in one mesh. The shader
 * gives every corner its height.
 *
 * Where a fine ring meets a coarser one, every second corner of its rim is
 * laid on its neighbour, so both rims have the same corners and no slit
 * opens between them.
 */
export function createSnowRings(scene: Scene): Mesh {
  const positions: number[] = [];
  const indices: number[] = [];
  RINGS.forEach(({ spacing, reach }, ring) => {
    const cells = Math.round((reach * 2) / spacing);
    const hole = ring === 0 ? 0 : RINGS[ring - 1]!.reach;
    const last = ring === RINGS.length - 1;
    const corners = new Int32Array((cells + 1) * (cells + 1)).fill(-1);
    const corner = (column: number, row: number): number => {
      const at = row * (cells + 1) + column;
      if (corners[at]! >= 0) return corners[at]!;
      const onRimX = row === 0 || row === cells;
      const onRimZ = column === 0 || column === cells;
      const c = !last && onRimX ? column - (column % 2) : column;
      const r = !last && onRimZ ? row - (row % 2) : row;
      positions.push(c * spacing - reach, 0, r * spacing - reach);
      corners[at] = positions.length / 3 - 1;
      return corners[at]!;
    };
    for (let row = 0; row < cells; row += 1) {
      const middleZ = Math.abs((row + 0.5) * spacing - reach);
      for (let column = 0; column < cells; column += 1) {
        const middleX = Math.abs((column + 0.5) * spacing - reach);
        if (middleX < hole && middleZ < hole) continue;
        const [a, b] = [corner(column, row), corner(column + 1, row)];
        const [c, d] = [corner(column, row + 1), corner(column + 1, row + 1)];
        indices.push(a, b, d, a, d, c);
      }
    }
  });
  const mesh = new Mesh("standing-snow", scene);
  const data = new VertexData();
  data.positions = positions;
  data.normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  data.indices = indices;
  data.applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.checkCollisions = false;
  // Its corners stand wherever the snow does, so its own flat box says nothing.
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.doNotSyncBoundingInfo = true;
  return mesh;
}
