import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Material } from "@babylonjs/core/Materials/material";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";

/** One copy of a model: where it stands, which way it is turned, and its size. */
export type ModelPlace = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly scale: number;
};

/** One detail level, and the metres it is drawn out to on High. */
export type ModelLevel = {
  readonly name: string;
  readonly geometry: VertexData;
  readonly until: number;
};

/** A copy keeps its level this much past the line, so one standing on it does not flicker. */
const SLACK = 1.1;

/**
 * Every copy of one model, each drawn at the detail its distance needs.
 *
 * A level is one mesh of thin instances, so however many copies there are, a
 * model costs at most one draw call a level, and a level nobody is near costs
 * none. The GPU hears about it only when a copy changes level.
 */
export class ModelInstances {
  readonly meshes: readonly Mesh[];
  /** Each copy's own matrix, worked out once: nothing here ever moves. */
  private readonly matrices: Float32Array;
  private readonly drawn: readonly Float32Array[];
  /** The level each copy is drawn at; one past the last is not drawn at all. */
  private readonly levelOf: Uint8Array;
  private reach = 1;

  constructor(
    scene: Scene,
    name: string,
    private readonly levels: readonly ModelLevel[],
    private readonly places: readonly ModelPlace[],
    material: Material,
  ) {
    this.matrices = placeMatrices(places);
    this.levelOf = new Uint8Array(places.length).fill(levels.length);
    this.drawn = levels.map(() => new Float32Array(places.length * 16));
    this.meshes = levels.map((level, index) => {
      const mesh = new Mesh(`${name}-${level.name}`, scene);
      level.geometry.applyToMesh(mesh);
      mesh.material = material;
      mesh.receiveShadows = true;
      mesh.isPickable = false;
      mesh.layerMask = FINE_DETAIL_LAYER;
      mesh.thinInstanceSetBuffer("matrix", this.drawn[index]!, 16, false);
      mesh.setEnabled(false);
      return mesh;
    });
  }

  /** Shortens every level's range: 1 is High, and lower settings ask for less. */
  setReach(reach: number): void {
    this.reach = reach;
  }

  /** Gives each copy the level for how far it is from the eye, and redraws if any changed. */
  update(eye: Readonly<{ x: number; z: number }>): void {
    let changed = false;
    this.places.forEach((place, index) => {
      const before = this.levelOf[index]!;
      const level = this.levelFor(Math.hypot(place.x - eye.x, place.z - eye.z), before);
      if (level === before) return;
      this.levelOf[index] = level;
      changed = true;
    });
    if (changed) this.redraw();
  }

  private levelFor(distance: number, now: number): number {
    const fits = this.levels.findIndex(
      ({ until }, level) => distance < until * this.reach * (now <= level ? SLACK : 1),
    );
    return fits === -1 ? this.levels.length : fits;
  }

  private redraw(): void {
    this.meshes.forEach((mesh, level) => {
      const into = this.drawn[level]!;
      let count = 0;
      this.levelOf.forEach((own, index) => {
        if (own !== level) return;
        into.set(this.matrices.subarray(index * 16, index * 16 + 16), count * 16);
        count += 1;
      });
      mesh.thinInstanceCount = count;
      // With no instances left Babylon draws the mesh itself, once, at the
      // world's centre. Switched off it is neither drawn nor in the shadows.
      mesh.setEnabled(count > 0);
      if (count === 0) return;
      mesh.thinInstanceBufferUpdated("matrix");
      mesh.thinInstanceRefreshBoundingInfo(false);
    });
  }
}

function placeMatrices(places: readonly ModelPlace[]): Float32Array {
  const matrices = new Float32Array(places.length * 16);
  places.forEach(({ x, y, z, turn, scale }, index) => {
    Matrix.Compose(
      new Vector3(scale, scale, scale),
      Quaternion.RotationYawPitchRoll(turn, 0, 0),
      new Vector3(x, y, z),
    ).copyToArray(matrices, index * 16);
  });
  return matrices;
}
