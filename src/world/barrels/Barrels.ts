import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { ModelQuality } from "../../settings/gameSettings";
import { circleBlocker, type GrassBlocker } from "../grassBlockers";
import type { House } from "../houses/buildHouse";
import { SETTLEMENTS } from "../houses/settlements";
import { loadModel } from "../models/loadModel";
import { ModelInstances } from "../models/ModelInstances";
import { MODEL_REACH } from "../models/modelReach";
import type { DistanceGroup } from "../ShownByDistance";
import { createBarrelColliders } from "./barrelColliders";
import { barrelRelief, createBarrelMaterial } from "./barrelMaterial";
import { barrelPlaces, type BarrelPlace } from "./barrelPlaces";
import { BARREL_LEVELS, BARREL_RADIUS } from "./barrelShape";

/**
 * The oak barrels by the houses: the first thing in the world made in Blender.
 *
 * The model arrives after the world is built, and the game does not wait for
 * it. What has to be there from the start is: the grass already keeps off, and
 * the blocks already stop the player. If the model never arrives the blocks go
 * too, so nobody walks into a barrel that cannot be seen.
 */
export class Barrels {
  private readonly places: readonly BarrelPlace[];
  readonly grassBlockers: readonly GrassBlocker[];
  /** The blocks to bump into, a settlement at a time, for `WorldStreaming` to switch. */
  readonly groups: readonly DistanceGroup[];
  private readonly colliders: readonly Mesh[];
  private readonly material: StandardMaterial;
  private relief: Texture | null = null;
  private model: ModelInstances | null = null;
  private quality: ModelQuality = "high";
  private eye = { x: 0, z: 0 };
  /** Settles once the model has arrived and is drawn, or has failed and the village goes without. */
  readonly ready: Promise<void>;

  /** `onDrawn` is told of each mesh once, when the model arrives: shadows and sun rays need it. */
  constructor(
    private readonly scene: Scene,
    houses: readonly House[],
    onDrawn: (mesh: Mesh) => void,
  ) {
    const settlements = SETTLEMENTS.map((settlement) => {
      const names = new Set(settlement.houses.map((house) => house.blueprint.name));
      const places = houses
        .filter((house) => names.has(house.blueprint.name))
        .flatMap((house) => barrelPlaces(house));
      const collider = createBarrelColliders(scene, `${settlement.name}-barrel-blocks`, places);
      return { settlement, places, nodes: collider ? [collider] : [] };
    });
    this.places = settlements.flatMap(({ places }) => places);
    this.colliders = settlements.flatMap(({ nodes }) => nodes);
    this.groups = settlements.map(({ settlement, nodes }) => ({
      x: settlement.centreX,
      z: settlement.centreZ,
      radius: settlement.clearance,
      nodes,
    }));
    this.grassBlockers = this.places.map(({ x, z, scale }) =>
      circleBlocker(x, z, BARREL_RADIUS * scale),
    );
    this.material = createBarrelMaterial(scene);
    this.ready = this.load(onDrawn);
  }

  /** Each barrel at the detail its distance needs. */
  update(eye: Readonly<{ x: number; z: number }>): void {
    this.eye = { x: eye.x, z: eye.z };
    this.model?.update(this.eye);
  }

  /** The nearest barrel no further than this from a point, or null. */
  inReach(at: Readonly<{ x: number; z: number }>, reach: number): BarrelPlace | null {
    let [nearest, away]: [BarrelPlace | null, number] = [null, reach];
    for (const place of this.places) {
      const distance = Math.hypot(place.x - at.x, place.z - at.z);
      if (distance < away) [nearest, away] = [place, distance];
    }
    return nearest;
  }

  /** Shows at once: the menu that changes it is open, so no step is running. */
  setQuality(quality: ModelQuality): void {
    this.quality = quality;
    // Low goes without the bumps: one texture read less, and one picture never fetched.
    if (quality !== "low") this.relief ??= barrelRelief(this.scene);
    this.material.bumpTexture = quality === "low" ? null : this.relief;
    this.model?.setReach(MODEL_REACH[quality]);
    this.model?.update(this.eye);
  }

  private async load(onDrawn: (mesh: Mesh) => void): Promise<void> {
    try {
      const geometry = await loadModel("models/barrel.glb");
      if (this.scene.isDisposed) return;
      const levels = BARREL_LEVELS.map(({ name, until }) => {
        const level = geometry.get(name);
        if (!level) throw new Error(`barrel.glb has no level called ${name}`);
        return { name, until, geometry: level };
      });
      this.model = new ModelInstances(this.scene, "barrel", levels, this.places, this.material);
      this.model.meshes.forEach(onDrawn);
      this.setQuality(this.quality);
    } catch (error) {
      console.warn("The barrels did not load; the village goes without them.", error);
      for (const collider of this.colliders) collider.dispose();
    }
  }
}
