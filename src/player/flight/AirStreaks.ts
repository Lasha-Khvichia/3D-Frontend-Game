import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import type { Scene } from "@babylonjs/core/scene";
import { lerp } from "../../world/blend";
import { FINE_DETAIL_LAYER } from "../../world/fineDetailLayer";
import { createSeededRandom } from "../../world/houses/seededRandom";
import { wetField } from "../../world/weather/wet/wetField";
import type { BroomFlight } from "./BroomFlight";

const STREAKS = 120;
/** Corners of one: two at the tail, two in the middle where it is brightest, two at the head. */
const CORNERS = 6;
/** Metres from the line of flight: never through the eye. */
const NEAREST = 2.6;
const FURTHEST = 17;
/** Metres of the line of flight they fill, and how much of that is behind the eye. */
const RUN = 90;
const BEHIND = 25;
/** Seconds of flight one is long, and metres wide for each metre it is away: about three pixels. */
const LASTS = 0.03;
const WIDTH = 0.005;
const BRIGHTEST = 0.5;
/** Drawn after the rain, whose place in the order is 1. */
const AFTER_THE_RAIN = 1.1;

/**
 * Streaks of air rushing past a rocket: what the eye judges speed by, when
 * the ground is far below.
 *
 * Each stands still in the air while the rider passes it, and one left behind
 * is met again ahead. One mesh, moved on the CPU and drawn from the first
 * frame, so lighting the rocket builds no shader.
 */
export class AirStreaks {
  readonly mesh: Mesh;
  private readonly corners = new Float32Array(STREAKS * CORNERS * 3);
  private readonly places: { across: number; up: number; away: number; along: number }[] = [];
  private readonly material: StandardMaterial;
  private readonly heading = new Vector3(0, 0, 1);
  private readonly turn = new Quaternion();
  private readonly was = { travelled: 0, thrust: 0 };
  private travelled = 0;
  private thrust = 0;
  private speed = 0;

  constructor(scene: Scene) {
    const random = createSeededRandom(4711);
    for (let i = 0; i < STREAKS; i += 1) {
      const angle = random() * Math.PI * 2;
      const away = lerp(NEAREST, FURTHEST, random() ** 0.7);
      this.places.push({
        across: Math.cos(angle),
        up: Math.sin(angle),
        away,
        along: random() * RUN,
      });
    }
    this.material = createStreakMaterial(scene);
    this.mesh = createStreakMesh(scene, this.corners);
    this.mesh.material = this.material;
    this.mesh.rotationQuaternion = this.turn;
  }

  /** Every step, after the flight has moved. */
  update(seconds: number, flight: BroomFlight): void {
    this.was.travelled = this.travelled;
    this.was.thrust = this.thrust;
    this.thrust = flight.thrust;
    this.mesh.setEnabled(this.thrust > 0 || this.was.thrust > 0);
    if (this.thrust === 0) return;
    this.speed = flight.velocity.length();
    this.travelled += this.speed * seconds;
    this.heading.copyFrom(flight.velocity).normalize();
    const { sky, skyStrength, sunStrength } = wetField;
    // As bright as the day it is seen in: white streaks at night look like snow.
    const lit = Math.min(1, 0.08 + 0.6 * skyStrength + 0.5 * Math.min(1, sunStrength));
    this.material.emissiveColor.set(lit * (0.7 + 0.3 * sky.r), lit * (0.7 + 0.3 * sky.g), lit);
  }

  /** Once per drawn frame, `progress` of the way between the last two steps. */
  present(progress: number, eye: Vector3): void {
    if (!this.mesh.isEnabled()) return;
    this.mesh.position.copyFrom(eye);
    const steep = Math.abs(this.heading.y) > 0.99;
    const up = steep ? Vector3.RightReadOnly : Vector3.UpReadOnly;
    Quaternion.FromLookDirectionLHToRef(this.heading, up, this.turn);
    const travelled = lerp(this.was.travelled, this.travelled, progress);
    const thrust = lerp(this.was.thrust, this.thrust, progress);
    this.places.forEach((place, index) => this.lay(place, index, travelled, thrust));
    this.mesh.updateVerticesData(VertexBuffer.PositionKind, this.corners);
  }

  /** Lays one streak along the flight, flat side to the eye. */
  private lay(
    { across, up, away, along }: { across: number; up: number; away: number; along: number },
    index: number,
    travelled: number,
    thrust: number,
  ): void {
    const middle = ((((along - travelled) % RUN) + RUN) % RUN) - BEHIND;
    const half = (this.speed * LASTS) / 2;
    const wide = (WIDTH * away * thrust) / 2;
    for (let corner = 0; corner < CORNERS; corner += 1) {
      const side = corner % 2 === 0 ? -wide : wide;
      const at = (index * CORNERS + corner) * 3;
      this.corners[at] = across * away - up * side;
      this.corners[at + 1] = up * away + across * side;
      this.corners[at + 2] = middle + (Math.floor(corner / 2) - 1) * half;
    }
  }
}

function createStreakMaterial(scene: Scene): StandardMaterial {
  const material = new StandardMaterial("air-streaks", scene);
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  material.specularColor = Color3.Black();
  material.emissiveColor = Color3.White();
  material.backFaceCulling = false;
  return material;
}

/** Every streak folded to nothing at the eye, see-through at both ends. */
function createStreakMesh(scene: Scene, corners: Float32Array): Mesh {
  const data = new VertexData();
  data.positions = corners;
  data.normals = Array.from({ length: STREAKS * CORNERS }, () => [0, 1, 0]).flat();
  data.colors = Array.from({ length: STREAKS * CORNERS }, (_, corner) => {
    const bright = Math.floor((corner % CORNERS) / 2) === 1;
    return [1, 1, 1, bright ? BRIGHTEST : 0];
  }).flat();
  data.indices = Array.from({ length: STREAKS }, (_, streak) => {
    const first = streak * CORNERS;
    return [0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4].map((corner) => first + corner);
  }).flat();
  const mesh = new Mesh("air-streaks", scene);
  data.applyToMesh(mesh, true);
  mesh.hasVertexAlpha = true;
  mesh.applyFog = false;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.alphaIndex = AFTER_THE_RAIN;
  mesh.layerMask = FINE_DETAIL_LAYER;
  return mesh;
}
