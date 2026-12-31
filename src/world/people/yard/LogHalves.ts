import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import { createSeededRandom, seedFromText } from "../../houses/seededRandom";
import { LOG_RADIUS } from "./yardSizes";

/** How many lie about before the first ones are cleared away. */
const MOST = 12;
const GRAVITY = 9.8;

type Half = {
  readonly at: Vector3;
  readonly speed: Vector3;
  /** Which way it was split off, how far it has tipped over, and how fast it tips. */
  yaw: number;
  tip: number;
  tipping: number;
  floor: number;
  lies: boolean;
};

const ONE = Vector3.One();
const turn = new Quaternion();
const place = new Matrix();

/**
 * The halves of the logs he has split, thrown to either side of the block, where
 * they fall over and lie. All of them are thin instances of one mesh. The
 * oldest are gone when new ones fall: he has stacked them.
 */
export class LogHalves {
  private readonly halves: Half[] = [];
  private readonly matrices = new Float32Array(MOST * 16);
  private readonly random = createSeededRandom(seedFromText("log-halves"));
  private oldest = 0;
  private arrived = false;

  constructor(readonly mesh: Mesh) {
    mesh.alwaysSelectAsActiveMesh = true;
  }

  /** The shape is here. With none lying about, one of no size is drawn, so that its shader is built at once. */
  arrive(): void {
    this.mesh.rotationQuaternion = null;
    this.mesh.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
    this.arrived = true;
    this.draw();
  }

  /** One log in two, from the middle of the block's top, either side of the blade. */
  fall(x: number, y: number, z: number, heading: number, floor: number): void {
    for (const side of [1, -1]) {
      const out = 1 + this.random() * 0.9;
      const [awayX, awayZ] = [Math.cos(heading) * side, -Math.sin(heading) * side];
      const along = (this.random() - 0.35) * 0.7;
      const half: Half = {
        at: new Vector3(x + awayX * 0.03, y, z + awayZ * 0.03),
        speed: new Vector3(
          awayX * out + Math.sin(heading) * along,
          0.7 + this.random() * 0.8,
          awayZ * out + Math.cos(heading) * along,
        ),
        yaw: heading + (side * Math.PI) / 2,
        ...{ tip: 0, tipping: 3.5 + this.random() * 4, floor, lies: false },
      };
      if (this.halves.length < MOST) this.halves.push(half);
      else this.halves[this.oldest] = half;
      this.oldest = (this.oldest + 1) % MOST;
    }
  }

  update(seconds: number): void {
    let moved = false;
    for (const half of this.halves) {
      if (half.lies) continue;
      moved = true;
      half.speed.y -= GRAVITY * seconds;
      half.at.addInPlace(half.speed.scale(seconds));
      half.tip = Math.min(Math.PI / 2, half.tip + half.tipping * seconds);
      const ground = half.floor + LOG_RADIUS * 0.55;
      if (half.at.y > ground) continue;
      half.at.y = ground;
      half.speed.set(half.speed.x * 0.4, Math.abs(half.speed.y) * 0.18, half.speed.z * 0.4);
      if (half.speed.length() < 0.25) [half.lies, half.tip] = [true, Math.PI / 2];
    }
    if (moved) this.draw();
  }

  private draw(): void {
    if (!this.arrived) return;
    this.halves.forEach(({ at, yaw, tip }, index) => {
      // It falls outward, on to its bark or its split face as it comes.
      Quaternion.RotationYawPitchRollToRef(yaw, tip, 0, turn);
      Matrix.ComposeToRef(ONE, turn, at, place);
      place.copyToArray(this.matrices, index * 16);
    });
    this.mesh.thinInstanceCount = Math.max(1, this.halves.length);
    this.mesh.thinInstanceBufferUpdated("matrix");
  }
}
