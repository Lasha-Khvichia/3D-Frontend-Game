import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import type { ModelQuality } from "../../../settings/gameSettings";
import { loadModel } from "../../models/loadModel";
import { MODEL_REACH } from "../../models/modelReach";
import type { Ground } from "../../terrain/Ground";
import type { WeatherState } from "../../weather/weatherState";
import { squareHash } from "../squareHash";
import { cellXOf, cellZOf, middleOf } from "../tilledField";
import { CropBatch, type CropPlace } from "./CropBatch";
import type { CropField } from "./CropField";
import { cropLookOf, type CropLook } from "./cropLook";
import { createCropMaterial } from "./cropMaterial";
import { CROP_MODELS, type CropModel } from "./cropModels";
import { CropWindPlugin } from "./CropWindPlugin";

/** The bottom of a furrow stands this far proud of the ground (`createSoilTile`, `soilTiles`). */
const FURROW = 0.018;
/** Metres walked before every square is given its detail level again. */
const RELAY_AFTER = 2.5;

type Level = { readonly until: number; readonly last: boolean; readonly batch: CropBatch };

/**
 * Everything growing, drawn. Each model at each detail level is one draw call
 * however large the field, and a square is worked out again only when the
 * hour turns, something is done to the field, or the player has walked.
 */
export class CropPlants {
  /** Settles once the models have arrived, or have failed and the fields look bare. */
  readonly ready: Promise<void>;
  private readonly material: StandardMaterial;
  private readonly wind: CropWindPlugin;
  private levels: ReadonlyMap<CropModel, readonly Level[]> | null = null;
  private reach = 1;
  private laid = { x: Infinity, z: Infinity, changes: -1 };
  private readonly place: CropPlace = {
    x: 0,
    y: 0,
    z: 0,
    slopeX: 0,
    slopeZ: 0,
    sideX: 1,
    sideZ: 1,
  };
  private readonly slope = { x: 0, z: 0 };
  private readonly look: CropLook = { model: "seed", height: 1, r: 1, g: 1, b: 1 };

  /** `onDrawn` is told of each mesh once, when the models arrive, and whether it casts a shadow. */
  constructor(
    private readonly scene: Scene,
    private readonly ground: Ground,
    private readonly field: CropField,
    onDrawn: (mesh: Mesh, casts: boolean) => void,
  ) {
    this.material = createCropMaterial(scene);
    this.wind = new CropWindPlugin(this.material);
    this.ready = this.load(onDrawn);
  }

  /** Every step: the wind blows on, and what changed is laid again. */
  update(seconds: number, eye: Readonly<{ x: number; z: number }>): void {
    this.wind.update(seconds);
    const { x, z, changes } = this.laid;
    const walked = Math.hypot(eye.x - x, eye.z - z);
    if (changes === this.field.changes && walked < RELAY_AFTER) return;
    this.relay(eye.x, eye.z);
  }

  setWeather(weather: Readonly<WeatherState>): void {
    this.wind.setWeather(weather);
  }

  /** Shows at once: the menu that changes it is open, so no step is running. */
  setQuality(quality: ModelQuality): void {
    this.reach = MODEL_REACH[quality];
    if (Number.isFinite(this.laid.x)) this.relay(this.laid.x, this.laid.z);
  }

  private relay(eyeX: number, eyeZ: number): void {
    this.laid = { x: eyeX, z: eyeZ, changes: this.field.changes };
    if (!this.levels) return;
    for (const levels of this.levels.values()) for (const { batch } of levels) batch.begin();
    for (const crop of this.field.all) {
      const cellX = cellXOf(crop.square);
      const cellZ = cellZOf(crop.square);
      const x = middleOf(cellX);
      const z = middleOf(cellZ);
      const look = cropLookOf(crop.kind, crop.now, this.look);
      const batch = this.levelAt(look.model, Math.hypot(x - eyeX, z - eyeZ));
      if (!batch) continue;
      const own = squareHash(cellX, cellZ);
      look.height *= 0.92 + 0.16 * own;
      batch.add(this.placeOf(x, z, own), look, 0.9 + 0.2 * squareHash(cellX, cellZ, 7));
    }
    for (const levels of this.levels.values()) for (const { batch } of levels) batch.finish();
  }

  /**
   * The finest level that reaches this far. A lower setting brings the simpler
   * levels nearer, but never makes a field vanish: the last one keeps its reach.
   */
  private levelAt(model: CropModel, distance: number): CropBatch | null {
    const levels = this.levels!.get(model)!;
    const fits = levels.find(({ until, last }) => distance < until * (last ? 1 : this.reach));
    return fits?.batch ?? null;
  }

  private placeOf(x: number, z: number, own: number): CropPlace {
    const { place, slope } = this;
    this.ground.slopeAt(x, z, slope);
    place.x = x;
    place.y = this.ground.heightAt(x, z) + FURROW;
    place.z = z;
    place.slopeX = slope.x;
    place.slopeZ = slope.z;
    place.sideX = own * 2 > 1 ? 1 : -1;
    place.sideZ = (own * 4) % 2 > 1 ? 1 : -1;
    return place;
  }

  private async load(onDrawn: (mesh: Mesh, casts: boolean) => void): Promise<void> {
    try {
      const geometry = await loadModel("models/crops.glb");
      if (this.scene.isDisposed) return;
      const levels = new Map<CropModel, readonly Level[]>();
      for (const [model, wanted] of Object.entries(CROP_MODELS)) {
        const built = wanted.map(({ name, until }, index) => {
          const called = `${model}-${name}`;
          const level = geometry.get(called);
          if (!level) throw new Error(`crops.glb has no mesh called ${called}`);
          const batch = new CropBatch(this.scene, called, level, this.material, model === "seed");
          // Past the first two levels a stem's shadow is thinner than the shadow map can hold.
          onDrawn(batch.mesh, name !== "far");
          return { until, last: index === wanted.length - 1, batch };
        });
        levels.set(model as CropModel, built);
      }
      this.levels = levels;
      if (Number.isFinite(this.laid.x)) this.relay(this.laid.x, this.laid.z);
    } catch (error) {
      console.warn("The crops' models did not load; the fields look bare.", error);
    }
  }
}
