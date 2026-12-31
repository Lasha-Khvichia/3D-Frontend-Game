import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import type { Roof } from "../../precipitation/Shelter";
import { snowHold } from "../deep/snowHold";

/** Which edge a corner rounds, how much snow is held there, and whether it is the top or the foot of a side. */
export const ROOF_LIP = "roofLip";
/** The roof under it: where its ridge is, which way it runs, how steep and how high it is. */
export const ROOF_RIDGE = "roofRidge";

/** Steps from an edge's side, 0, over its rounded lip to the flat, 1. */
const LIP = [0, 0.25, 0.5, 0.75, 1] as const;
/** Metres in from an edge where the plain rows start: past the widest lip (`WIDEST_LIP`). */
const INSIDE = 0.4;
/** Metres between plain rows, and the rows that round the ridge. */
const ROW = 1.1;
const RIDGE = [-0.8, -0.45, -0.2, 0, 0.2, 0.45, 0.8] as const;
/** Snow on a roof is far from any water. */
const DRY = 10;

/** One row of corners: metres from the roof's middle, and its place on a lip, 0 where it is on none. */
type Row = { readonly at: number; readonly lip: number };

type Corners = {
  readonly positions: number[];
  readonly normals: number[];
  readonly lips: number[];
  readonly ridges: number[];
  readonly indices: number[];
};

/**
 * The snow of several roofs as one mesh, lying flat on them: the shader lifts
 * it by the depth that lies (`roofSnowGlsl.ts`).
 */
export function createRoofSnow(name: string, roofs: readonly Roof[], scene: Scene): Mesh {
  const corners: Corners = { positions: [], normals: [], lips: [], ridges: [], indices: [] };
  for (const roof of roofs) coverRoof(corners, roof);
  const mesh = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = corners.positions;
  data.normals = corners.normals;
  data.indices = corners.indices;
  data.applyToMesh(mesh);
  mesh.setVerticesData(ROOF_LIP, corners.lips, false, 4);
  mesh.setVerticesData(ROOF_RIDGE, corners.ridges, false, 4);
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  mesh.freezeWorldMatrix();
  return mesh;
}

function coverRoof(corners: Corners, roof: Roof): void {
  const along = rowsOver(roof.halfAlong, []);
  const across = rowsOver(roof.halfAcross, RIDGE);
  const first = corners.positions.length / 3;
  for (const a of along) for (const b of across) addCorner(corners, roof, a, b, true);
  const facing = roof.ridgeAlongX ? 1 : -1;
  for (let a = 0; a + 1 < along.length; a += 1) {
    for (let b = 0; b + 1 < across.length; b += 1) {
      const at = first + a * across.length + b;
      addSquare(corners.indices, at, at + across.length, at + 1, at + across.length + 1, facing);
    }
  }
  const ends = [across[0]!, across.at(-1)!] as const;
  const gables = [along[0]!, along.at(-1)!] as const;
  const side = (points: readonly (readonly [Row, Row])[], turned: number): void =>
    addSide(corners, roof, points, turned);
  side(
    along.map((a) => [a, ends[0]]),
    facing,
  );
  side(
    along.map((a) => [a, ends[1]]),
    -facing,
  );
  side(
    across.map((b) => [gables[0], b]),
    -facing,
  );
  side(
    across.map((b) => [gables[1], b]),
    facing,
  );
}

/** Rows from one edge of a roof to the other: two rounded lips, and plain rows between, `within` among them. */
function rowsOver(half: number, within: readonly number[]): Row[] {
  const plain = [...within];
  const from = within.length > 0 ? within.at(-1)! : 0;
  const count = Math.max(1, Math.round((half - INSIDE - from) / ROW));
  for (let i = within.length > 0 ? 1 : 0; i <= count; i += 1) {
    const at = from + ((half - INSIDE - from) * i) / count;
    plain.push(at);
    if (at > 0) plain.push(-at);
  }
  plain.sort((a, b) => a - b);
  return [
    ...LIP.map((step) => ({ at: -half, lip: -1 - step })),
    ...plain.map((at) => ({ at, lip: 0 })),
    ...[...LIP].reverse().map((step) => ({ at: half, lip: 1 + step })),
  ];
}

/** The upright side of the snow along one edge, from the roof up to its lip. */
function addSide(
  corners: Corners,
  roof: Roof,
  edge: readonly (readonly [Row, Row])[],
  facing: number,
): void {
  const first = corners.positions.length / 3;
  for (const [a, b] of edge) {
    addCorner(corners, roof, a, b, false);
    addCorner(corners, roof, a, b, true);
  }
  for (let i = 0; i + 1 < edge.length; i += 1) {
    const at = first + i * 2;
    addSquare(corners.indices, at, at + 2, at + 1, at + 3, facing);
  }
}

function addCorner(corners: Corners, roof: Roof, a: Row, b: Row, isTop: boolean): void {
  const { centreX, centreZ, ridgeAlongX, ridgeY, fall } = roof;
  const [x, z] = ridgeAlongX ? [centreX + a.at, centreZ + b.at] : [centreX + b.at, centreZ + a.at];
  const [lipX, lipZ] = ridgeAlongX ? [a.lip, b.lip] : [b.lip, a.lip];
  corners.positions.push(x, ridgeY - Math.abs(b.at) * fall, z);
  corners.normals.push(0, 1, 0);
  corners.lips.push(lipX, lipZ, snowHold(x, z, DRY, fall), isTop ? 1 : 0);
  corners.ridges.push(ridgeAlongX ? centreZ : centreX, ridgeAlongX ? 1 : 0, fall, ridgeY);
}

/** Two triangles between four corners, wound to be seen from the side `facing` says. */
function addSquare(
  indices: number[],
  near: number,
  next: number,
  far: number,
  beyond: number,
  facing: number,
): void {
  if (facing > 0) indices.push(near, next, beyond, near, beyond, far);
  else indices.push(near, beyond, next, near, far, beyond);
}
