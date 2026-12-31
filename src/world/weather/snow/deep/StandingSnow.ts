import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { setDrawnCorners } from "../../../../core/keptDrawing";
import { FINE_DETAIL_LAYER } from "../../../fineDetailLayer";
import { createSnowRings } from "./createSnowRings";
import type { SnowBed } from "./SnowBed";
import { RING_JUMP } from "./snowSizes";
import { StandingSnowPlugin } from "./StandingSnowPlugin";

/** One triangle, where it is never seen: what is drawn while no snow lies. */
const NEXT_TO_NOTHING = 3;

/**
 * The snow round the player as a thing with height: 25 m of it each way, close
 * enough to hold a boot print. Past that the ground itself is raised
 * (`SnowGroundPlugin`).
 *
 * It is never switched off. With no snow it draws one triangle, so its
 * shaders are built behind the loading screen and not in the first snowfall,
 * which would freeze the game.
 */
export class StandingSnow {
  readonly mesh: Mesh;
  private readonly corners: number;

  constructor(scene: Scene, bed: SnowBed) {
    this.mesh = createSnowRings(scene);
    this.corners = this.mesh.getTotalIndices();
    const material = new StandardMaterial("standing-snow", scene);
    material.diffuseColor = Color3.White();
    material.specularColor = Color3.Black();
    new StandingSnowPlugin(material, bed);
    this.mesh.material = material;
    this.mesh.receiveShadows = true;
    this.mesh.layerMask = FINE_DETAIL_LAYER;
  }

  /** Every step. `lying` says whether there is any snow within reach. */
  follow(x: number, z: number, lying: boolean): void {
    this.mesh.position.x = Math.round(x / RING_JUMP) * RING_JUMP;
    this.mesh.position.z = Math.round(z / RING_JUMP) * RING_JUMP;
    setDrawnCorners(this.mesh, lying ? this.corners : NEXT_TO_NOTHING);
  }
}
