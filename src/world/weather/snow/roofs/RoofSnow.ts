import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { setDrawnCorners } from "../../../../core/keptDrawing";
import { FINE_DETAIL_LAYER } from "../../../fineDetailLayer";
import type { DistanceGroup } from "../../../ShownByDistance";
import type { Roof } from "../../precipitation/Shelter";
import { MOST_HELD } from "../deep/snowSizes";
import { snowField } from "../snowField";
import { LEAST_ROOM, leaveRoom, roomFor } from "../snowRoom";
import { createRoofSnow } from "./createRoofSnow";
import { RoofSnowPlugin } from "./RoofSnowPlugin";

/** Metres of snow under which only the roof's own paint shows it: the sheet is still below the roof. */
const SHOWS_FROM = 0.03;
/** One triangle, under the roof: what is drawn while no snow lies. */
const NEXT_TO_NOTHING = 3;
/** Roofs closer together than this are drawn as one. */
const TOGETHER = 120;

/**
 * Snow lying on the roofs, as deep as it lies on the ground beside them. One
 * mesh a settlement, so a village's roofs cost one draw call.
 *
 * It is never switched off for want of snow, like the snow on the ground
 * (`StandingSnow`): its shaders are built behind the loading screen, not in
 * the first snowfall.
 */
export class RoofSnow {
  /** Each settlement's, to be hidden with its houses. */
  readonly groups: readonly DistanceGroup[];
  readonly meshes: readonly Mesh[];
  private readonly corners: readonly number[];
  private room = LEAST_ROOM;

  constructor(scene: Scene, roofs: readonly Roof[]) {
    const material = new StandardMaterial("roof-snow", scene);
    material.diffuseColor = Color3.White();
    material.specularColor = Color3.Black();
    new RoofSnowPlugin(material);
    const places = settled(roofs);
    this.meshes = places.map((place, index) => {
      const mesh = createRoofSnow(`roof-snow-${index}`, place, scene);
      mesh.material = material;
      mesh.layerMask = FINE_DETAIL_LAYER;
      leaveRoom(mesh, LEAST_ROOM);
      return mesh;
    });
    this.corners = this.meshes.map((mesh) => mesh.getTotalIndices());
    this.groups = places.map((place, index) => ({
      ...around(place),
      nodes: [this.meshes[index]!],
    }));
    this.update();
  }

  /** Every step, once the snow's depth is known (`snowField`). */
  update(): void {
    const deep = snowField.deep[0]! * MOST_HELD;
    const room = roomFor(deep);
    this.meshes.forEach((mesh, index) => {
      if (room !== this.room) leaveRoom(mesh, room);
      setDrawnCorners(mesh, deep > SHOWS_FROM ? this.corners[index]! : NEXT_TO_NOTHING);
    });
    this.room = room;
  }
}

/** The roofs by the place they belong to: each with every other near the first of its place. */
function settled(roofs: readonly Roof[]): Roof[][] {
  const places: Roof[][] = [];
  for (const roof of roofs) {
    const near = places.find(([first]) => apart(first!, roof) < TOGETHER);
    if (near) near.push(roof);
    else places.push([roof]);
  }
  return places;
}

function around(place: readonly Roof[]): { x: number; z: number; radius: number } {
  const x = place.reduce((sum, roof) => sum + roof.centreX, 0) / place.length;
  const z = place.reduce((sum, roof) => sum + roof.centreZ, 0) / place.length;
  const reach = (roof: Roof): number =>
    Math.hypot(roof.centreX - x, roof.centreZ - z) + Math.hypot(roof.halfAlong, roof.halfAcross);
  return { x, z, radius: Math.max(...place.map(reach)) };
}

const apart = (a: Roof, b: Roof): number =>
  Math.hypot(a.centreX - b.centreX, a.centreZ - b.centreZ);
