import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { lookReachesBox } from "../../player/aim/lookReachesBox";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import type { House } from "../houses/buildHouse";
import { loadModel } from "../models/loadModel";
import { modelTexture } from "../models/modelTexture";
import { createRockCollider } from "../rocks/createRockCollider";
import type { HouseName } from "../houses/houseShapes";
import { bedPlaceIn, HOME, type BedPlace } from "./bedPlace";

/** Metres from the eye the bed can be got into. */
const REACH = 2.4;

/**
 * A bed: the player's, in the cottage that is theirs, or a villager's in his own.
 *
 * The mesh is there from the start and its shape arrives later, so the fire's
 * shadows can be told of it when they are built. If it never arrives, the
 * block goes too, and there is nowhere to sleep.
 */
export class Bed {
  readonly mesh: Mesh;
  readonly place: BedPlace;
  /** Settles once the bed has arrived, or has failed. */
  readonly ready: Promise<void>;
  private readonly block: Mesh;
  private arrived = false;

  constructor(scene: Scene, houses: readonly House[], owner: HouseName = HOME) {
    const home = houses.find((house) => house.blueprint.name === owner);
    if (!home) throw new Error(`The village has no house called ${owner}`);
    this.place = bedPlaceIn(home);
    this.block = createBlock(scene, this.place);
    this.mesh = new Mesh("bed", scene);
    this.mesh.position.copyFrom(this.place.middle);
    this.mesh.isPickable = false;
    this.mesh.receiveShadows = true;
    this.mesh.layerMask = FINE_DETAIL_LAYER;
    // Indoors for good: no frost and no snow ever reaches it.
    const material = new StandardMaterial("bed", scene);
    material.diffuseTexture = modelTexture(scene, "models/bed-colour.webp");
    material.specularColor = Color3.Black();
    this.mesh.material = material;
    this.mesh.freezeWorldMatrix();
    this.ready = this.load(scene);
  }

  /** Whether a look from here rests on the bed, close enough to get in. */
  isLookedAt(from: Vector3, facing: Vector3): boolean {
    return this.arrived && lookReachesBox(from, facing, this.place.low, this.place.high, REACH);
  }

  private async load(scene: Scene): Promise<void> {
    try {
      const shape = (await loadModel("models/bed.glb")).get("near");
      if (!shape) throw new Error("bed.glb has no level called near");
      if (scene.isDisposed) return;
      shape.applyToMesh(this.mesh);
      this.arrived = true;
    } catch (error) {
      console.warn("The bed did not load; there is nowhere to sleep.", error);
      this.block.dispose();
    }
  }
}

/**
 * What the player bumps into: one upright block, back to both walls, so there
 * is no slot behind the bed to be squeezed into. As high as the walls: from
 * the top of a bed the player's climb reached the wall's own top, and they
 * ended up standing in the roof.
 */
function createBlock(scene: Scene, { low, high, blockTop }: BedPlace): Mesh {
  const outline = [
    [low.x, low.z],
    [high.x, low.z],
    [high.x, high.z],
    [low.x, high.z],
  ] as const;
  const middle = [(low.x + high.x) / 2, (low.z + high.z) / 2] as const;
  return createRockCollider(scene, "bed-block", outline, middle, 0, blockTop);
}
