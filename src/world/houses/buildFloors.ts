import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import { modelTexture } from "../models/modelTexture";
import type { House } from "./buildHouse";
import {
  FLOOR_TOP,
  floorAreas,
  GAP_STRIP,
  layFloorBoards,
  STRIP_LONG,
  STRIPS,
  type FloorArea,
  type FloorBoard,
} from "./layFloorBoards";

/** Metres from the top of the boards down to the dark under them, seen where two are butted. */
const UNDER = 0.006;

type Corner = readonly [x: number, y: number, z: number, u: number, v: number];

/**
 * The wooden floors of every house, as one mesh and one draw call: some 100
 * boards a house, two triangles each. Never hidden by distance, so its
 * shaders are built behind the loading screen and not at the first door.
 *
 * Nothing collides with it. The feet stay on the ground it is laid on, 2 cm
 * under its top, and no eye is near enough to its own feet to see that.
 */
export function buildFloors(scene: Scene, houses: readonly House[]): Mesh {
  const sheets = new FloorSheets();
  for (const house of houses) {
    for (const board of layFloorBoards(house)) sheets.board(board);
    for (const area of floorAreas(house)) sheets.under(area);
    for (const { kind, centre, along, outward, width, wallThickness } of house.openings) {
      if (kind !== "door") continue;
      const face = centre.add(outward.scale(wallThickness / 2));
      sheets.step(face.x, face.z, along.x * (width / 2), along.z * (width / 2), outward);
    }
  }
  const mesh = new Mesh("floors", scene);
  sheets.shape().applyToMesh(mesh);
  mesh.isPickable = false;
  mesh.receiveShadows = true;
  mesh.layerMask = FINE_DETAIL_LAYER;
  // Indoors for good, like the bed: no frost and no snow ever reaches it.
  const material = new StandardMaterial("floor", scene);
  const wood = modelTexture(scene, "models/floor-colour.webp");
  // Boards are nearly always seen aslant, where a floor blurs first.
  wood.anisotropicFilteringLevel = 8;
  material.diffuseTexture = wood;
  material.specularColor = Color3.Black();
  mesh.material = material;
  mesh.freezeWorldMatrix();
  return mesh;
}

/** Collects flat four-cornered sheets, each with a normal of its own. */
class FloorSheets {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  board({ minX, maxX, minZ, maxZ, alongX, strip, cutAt }: FloorBoard): void {
    const from = cutAt / STRIP_LONG;
    const to = from + (alongX ? maxX - minX : maxZ - minZ) / STRIP_LONG;
    const [near, far] = [strip / STRIPS, (strip + 1) / STRIPS];
    const y = FLOOR_TOP;
    this.flat([
      [minX, y, minZ, from, near],
      alongX ? [maxX, y, minZ, to, near] : [maxX, y, minZ, from, far],
      [maxX, y, maxZ, to, far],
      alongX ? [minX, y, maxZ, from, far] : [minX, y, maxZ, to, near],
    ]);
  }

  /** The dark under the boards. */
  under({ minX, maxX, minZ, maxZ }: FloorArea): void {
    const y = FLOOR_TOP - UNDER;
    const [u, v] = [0.5, (GAP_STRIP + 0.5) / STRIPS];
    this.flat([
      [minX, y, minZ, u, v],
      [maxX, y, minZ, u, v],
      [maxX, y, maxZ, u, v],
      [minX, y, maxZ, u, v],
    ]);
  }

  /** The front of the last board in a doorway, down to the ground outside. */
  step(
    x: number,
    z: number,
    halfX: number,
    halfZ: number,
    outward: { readonly x: number; readonly z: number },
  ): void {
    // Babylon's fronts are wound the other way round than usual: see CLAUDE.md.
    const way = halfZ * outward.x - halfX * outward.z > 0 ? 1 : -1;
    const [atX, atZ] = [halfX * way, halfZ * way];
    const [u, v] = [Math.hypot(halfX, halfZ) / STRIP_LONG, 0.4 / STRIPS];
    this.sheet(
      [
        [x - atX, 0, z - atZ, -u, v],
        [x + atX, 0, z + atZ, u, v],
        [x + atX, FLOOR_TOP, z + atZ, u, v * 1.2],
        [x - atX, FLOOR_TOP, z - atZ, -u, v * 1.2],
      ],
      [outward.x, 0, outward.z],
    );
  }

  shape(): VertexData {
    const shape = new VertexData();
    shape.positions = this.positions;
    shape.normals = this.normals;
    shape.uvs = this.uvs;
    shape.indices = this.indices;
    return shape;
  }

  private flat(corners: readonly Corner[]): void {
    this.sheet(corners, [0, 1, 0]);
  }

  private sheet(corners: readonly Corner[], normal: readonly [number, number, number]): void {
    const first = this.positions.length / 3;
    for (const [x, y, z, u, v] of corners) {
      this.positions.push(x, y, z);
      this.normals.push(...normal);
      this.uvs.push(u, v);
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}
