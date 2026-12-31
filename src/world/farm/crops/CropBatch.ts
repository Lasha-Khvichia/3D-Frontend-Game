import { BoundingInfo } from "@babylonjs/core/Culling/boundingInfo";
import type { Material } from "@babylonjs/core/Materials/material";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { setInstances } from "../../../core/keptDrawing";
import { FINE_DETAIL_LAYER } from "../../fineDetailLayer";
import type { CropLook } from "./cropLook";

/** Squares there is room for at first. It doubles whenever a field outgrows it. */
const ROOM = 64;
/** Metres a square's plants reach past its middle, blown over, and the tallest stands. */
const SPREAD = 1.1;
const TALLEST = 1.8;

/** Where one square's plants stand: its middle, the slope of its ground, and how it is turned. */
export type CropPlace = {
  x: number;
  y: number;
  z: number;
  slopeX: number;
  slopeZ: number;
  /** 1 or -1 along each side: four ways round, so no two neighbours are alike. */
  sideX: number;
  sideZ: number;
};

/** Every square drawn with one model at one detail level: one mesh, one draw call. */
export class CropBatch {
  readonly mesh: Mesh;
  private matrices = new Float32Array(0);
  private colours = new Float32Array(0);
  private count = 0;
  private readonly low = new Vector3();
  private readonly high = new Vector3();

  /**
   * `alwaysDrawn` keeps the mesh on with nothing in it: one square of no size.
   * On WebGPU the first thing a material draws builds its pipelines, for the
   * view and for the shadows, and the game would freeze on the first seed.
   */
  constructor(
    scene: Scene,
    name: string,
    geometry: VertexData,
    material: Material,
    private readonly alwaysDrawn: boolean,
  ) {
    this.mesh = new Mesh(`crop-${name}`, scene);
    geometry.applyToMesh(this.mesh);
    this.mesh.material = material;
    this.mesh.receiveShadows = true;
    this.mesh.isPickable = false;
    this.mesh.layerMask = FINE_DETAIL_LAYER;
    this.mesh.alwaysSelectAsActiveMesh = alwaysDrawn;
    this.makeRoom(ROOM);
    this.begin();
    this.finish();
  }

  /** Forgets every square, to be laid afresh. */
  begin(): void {
    this.count = 0;
    this.low.setAll(Infinity);
    this.high.setAll(-Infinity);
  }

  /**
   * Stands one square's plants in their furrows. The rows follow the slope of
   * the ground and the stems still point at the sky: a shear, not a turn.
   */
  add(place: Readonly<CropPlace>, look: Readonly<CropLook>, shade: number): void {
    if ((this.count + 1) * 16 > this.matrices.length) this.makeRoom(this.count * 2);
    const { x, y, z, slopeX, slopeZ, sideX, sideZ } = place;
    const at = this.count * 16;
    this.matrices.set([sideX, slopeX * sideX, 0, 0, 0, look.height, 0, 0], at);
    this.matrices.set([0, slopeZ * sideZ, sideZ, 0, x, y, z, 1], at + 8);
    this.colours.set([look.r * shade, look.g * shade, look.b * shade, 1], this.count * 4);
    this.low.minimizeInPlaceFromFloats(x - SPREAD, y - SPREAD, z - SPREAD);
    this.high.maximizeInPlaceFromFloats(x + SPREAD, y + TALLEST, z + SPREAD);
    this.count += 1;
  }

  /** Sends what was laid to the graphics card, and nothing past it. */
  finish(): void {
    const { mesh } = this;
    mesh.setEnabled(this.count > 0 || this.alwaysDrawn);
    if (this.count > 0) mesh.setBoundingInfo(new BoundingInfo(this.low, this.high));
    else this.matrices.fill(0, 0, 15).fill(1, 15, 16);
    // Never 0, even switched off: every mesh is made ready behind the loading
    // screen, and one with no instances then gets a shader without their colours.
    const drawn = Math.max(1, this.count);
    mesh.thinInstanceCount = drawn;
    mesh.thinInstancePartialBufferUpdate("matrix", this.matrices.subarray(0, drawn * 16), 0);
    mesh.thinInstancePartialBufferUpdate("color", this.colours.subarray(0, drawn * 4), 0);
  }

  private makeRoom(squares: number): void {
    const [matrices, colours] = [this.matrices, this.colours];
    this.matrices = new Float32Array(squares * 16);
    this.colours = new Float32Array(squares * 4);
    this.matrices.set(matrices);
    this.colours.set(colours);
    setInstances(this.mesh, "matrix", this.matrices);
    setInstances(this.mesh, "color", this.colours);
  }
}
