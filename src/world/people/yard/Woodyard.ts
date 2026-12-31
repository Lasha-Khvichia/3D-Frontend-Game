import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { FINE_DETAIL_LAYER } from "../../fineDetailLayer";
import type { Footprint } from "../../footprint";
import { circleBlocker, rectangleBlocker, type GrassBlocker } from "../../grassBlockers";
import { loadModel } from "../../models/loadModel";
import { modelTexture } from "../../models/modelTexture";
import { createRockCollider } from "../../rocks/createRockCollider";
import { frostSurface } from "../../seasons/FrostPlugin";
import type { DistanceGroup } from "../../ShownByDistance";
import { snowSurface } from "../../weather/snow/SnowGroundPlugin";
import type { RoundThing } from "../paths/walkGrid";
import { AXE_LONG, BLOCK_AHEAD, BLOCK_HIGH, LOG_HIGH, STACK, type Chopping } from "../poses/chop";
import { LogHalves } from "./LogHalves";
import { BLOCK_RADIUS, LOG_RADIUS, PILE_DEEP, PILE_HIGH, PILE_LONG } from "./yardSizes";
import { BENCH_DEEP, BENCH_HIGH, BENCH_LONG } from "./yardSizes";

/** A spot, and the way somebody standing at it looks: 0 is north, a quarter turn is east. */
export type Spot = { readonly x: number; readonly z: number; readonly heading: number };

/** The parts of the model, by the names its script gives them. */
const PARTS = ["block", "pile", "bench", "axe", "log"] as const;
type Part = (typeof PARTS)[number];

/** Metres round the block where no grass is left. */
const TRODDEN = 1.35;
/** The waiting logs: how many rows, and how many in the lowest. */
const STACK_ROWS = 3;
const STACK_WIDE = 4;
/** Radians the axe leans back out of the block, and seconds it takes to get there. */
const LEANS = 0.62;
const SWINGS_BACK = 0.35;

const stuck = new Quaternion();
const upright = new Vector3();
const edge = new Vector3();
const side = new Vector3();

/**
 * A woodcutter's yard: the block he splits logs on, the pile he stacks them in, the
 * bench by his door, and the axe, which stands in the block whenever it is not in his hands.
 *
 * What stands still is there from the start as something to walk round and for
 * the grass to keep off; its shapes arrive later. The axe and the log follow his
 * hands (`follow`).
 */
export class Woodyard {
  readonly solid: { readonly round: readonly RoundThing[]; readonly boxes: readonly Footprint[] };
  readonly grassBlockers: readonly GrassBlocker[];
  /** Settles once everything has arrived, or has failed. */
  readonly ready: Promise<void>;
  readonly meshes: readonly Mesh[];
  readonly halves: LogHalves;
  /** The logs still to be split, stacked where his left hand finds them. */
  private readonly waiting: Mesh;
  private readonly parts: Record<Part, Mesh>;
  private readonly blocks: Mesh[];
  /** Seconds since the axe was put down; endless while it is in his hands. */
  private resting = SWINGS_BACK;

  /** `work` is where he stands to split wood, `bench` where he sits. */
  constructor(
    private readonly scene: Scene,
    readonly work: Spot,
    readonly bench: Spot,
    heightAt: (x: number, z: number) => number,
  ) {
    const material = yardMaterial(scene);
    const make = (part: string): Mesh => {
      const mesh = new Mesh(`woodyard-${part}`, scene);
      mesh.material = material;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      mesh.layerMask = FINE_DETAIL_LAYER;
      mesh.rotationQuaternion = new Quaternion();
      return mesh;
    };
    this.parts = {
      block: make("block"),
      pile: make("pile"),
      bench: make("bench"),
      axe: make("axe"),
      log: make("log"),
    };
    this.halves = new LogHalves(make("halves"));
    this.waiting = make("waiting");

    const block = ahead(work, BLOCK_AHEAD, 0);
    const pile = ahead(work, 0.35, 2.0);
    const { parts } = this;
    parts.block.position.set(block.x, heightAt(block.x, block.z), block.z);
    parts.pile.position.set(pile.x, heightAt(pile.x, pile.z), pile.z);
    Quaternion.RotationYawPitchRollToRef(
      work.heading - Math.PI / 2,
      0,
      0,
      parts.pile.rotationQuaternion!,
    );
    parts.bench.position.set(bench.x, heightAt(bench.x, bench.z), bench.z);
    Quaternion.RotationYawPitchRollToRef(bench.heading, 0, 0, parts.bench.rotationQuaternion!);
    for (const still of [parts.block, parts.pile, parts.bench]) still.freezeWorldMatrix();

    const pileBox = boxRound(pile, work.heading - Math.PI / 2, PILE_LONG, PILE_DEEP);
    const benchBox = boxRound(bench, bench.heading, BENCH_LONG, BENCH_DEEP);
    this.solid = {
      round: [
        { x: block.x, z: block.z, radius: BLOCK_RADIUS },
        { ...ahead(work, STACK.ahead, STACK.right - 0.1), radius: 0.3 },
      ],
      boxes: [pileBox, benchBox],
    };
    this.grassBlockers = [
      // Where he stands and where the halves fall, the grass is trodden away.
      circleBlocker(block.x, block.z, TRODDEN),
      rectangleBlocker(pileBox),
      rectangleBlocker(benchBox),
    ];
    this.blocks = [
      createRockCollider(
        scene,
        "chopping-block",
        circle(block, BLOCK_RADIUS),
        [block.x, block.z],
        -0.3,
        BLOCK_HIGH,
      ),
      createRockCollider(
        scene,
        "woodpile-block",
        cornersOf(pileBox),
        [pile.x, pile.z],
        -0.3,
        PILE_HIGH,
      ),
      createRockCollider(
        scene,
        "bench-block",
        cornersOf(benchBox),
        [bench.x, bench.z],
        -0.3,
        BENCH_HIGH,
      ),
    ];
    this.meshes = [...PARTS.map((part) => parts[part]), this.halves.mesh, this.waiting];
    parts.log.setEnabled(false);
    this.lean(1);
    this.ready = this.load();
  }

  /** What is hidden with the houses' trim, and what stops the player with it. */
  get group(): DistanceGroup {
    const { x, z } = this.parts.block.position;
    return { x, z, radius: 4, nodes: [...this.meshes, ...this.blocks] };
  }

  /**
   * Puts the axe in his hands, and the log where it is. `log` is null once it is split, or
   * before he has it. `share` is how far the axe has come from the block to his hands.
   */
  follow(
    root: Vector3,
    heading: number,
    chopping: Chopping,
    log: "held" | "set" | null,
    share: number,
  ): void {
    const { axe, log: whole } = this.parts;
    this.resting = Infinity;
    place(root, heading, chopping.butt, axe.position);
    // The handle is the axe's y, the look of its edge its z.
    face(heading, chopping.along, upright);
    face(heading, chopping.edge, edge);
    Vector3.CrossToRef(upright, edge, side);
    Quaternion.RotationQuaternionFromAxisToRef(side, upright, edge, axe.rotationQuaternion!);
    if (share < 1) this.lean(1 - share);
    whole.setEnabled(log !== null);
    if (log !== null) place(root, heading, chopping.log, whole.position);
  }

  /** He has done for now: the axe goes back into the block, and the last log is gone. */
  layDown(): void {
    this.parts.log.setEnabled(false);
    this.resting = 0;
  }

  update(seconds: number): void {
    this.halves.update(seconds);
    if (this.resting === Infinity || this.resting > SWINGS_BACK) return;
    this.resting += seconds;
    this.lean(Math.min(1, this.resting / SWINGS_BACK));
  }

  /** Moves the axe `share` of the way to where it stands in the block. */
  private lean(share: number): void {
    const { axe, block } = this.parts;
    Quaternion.RotationYawPitchRollToRef(this.work.heading, Math.PI - LEANS, 0, stuck);
    Quaternion.SlerpToRef(axe.rotationQuaternion!, stuck, share, axe.rotationQuaternion!);
    // From the edge, sunk a finger deep in the top of the block, back up to the butt.
    upright.set(0, AXE_LONG, 0.115).rotateByQuaternionToRef(stuck, side);
    edge.copyFrom(block.position).subtractInPlace(side);
    edge.y += BLOCK_HIGH - 0.02;
    Vector3.LerpToRef(axe.position, edge, share, axe.position);
  }

  /** The blow has landed: the log falls apart in two. */
  splitLog(): void {
    const { block } = this.parts;
    const top = block.position.y + BLOCK_HIGH + LOG_HIGH / 2;
    this.halves.fall(block.position.x, top, block.position.z, this.work.heading, block.position.y);
  }

  /** Three rows of logs lying side by side, their ends to him, as high as he picks them up from. */
  private stackLogs(): void {
    const { work, waiting } = this;
    const middle = ahead(work, STACK.ahead, STACK.right);
    waiting.position.set(middle.x, this.parts.block.position.y, middle.z);
    Quaternion.RotationYawPitchRollToRef(work.heading, 0, 0, waiting.rotationQuaternion!);
    const matrices: number[] = [];
    const place = new Matrix();
    for (let row = 0; row < STACK_ROWS; row += 1) {
      const count = STACK_WIDE - row;
      for (let log = 0; log < count; log += 1) {
        const x = (log - (count - 1) / 2) * LOG_RADIUS * 2.02;
        const y = LOG_RADIUS + row * LOG_RADIUS * 1.76;
        // Laid down, and no two turned alike.
        Matrix.RotationYawPitchRollToRef(0.05 * (((row * 3 + log) % 3) - 1), Math.PI / 2, 0, place);
        Matrix.RotationY(row * 1.9 + log * 2.3).multiplyToRef(place, place);
        place.setTranslationFromFloats(x, y, (((row + log * 2) % 3) - 1) * 0.02);
        matrices.push(...place.asArray());
      }
    }
    waiting.thinInstanceSetBuffer("matrix", new Float32Array(matrices), 16, true);
    waiting.freezeWorldMatrix();
  }

  private async load(): Promise<void> {
    try {
      const shapes = await loadModel("models/woodyard.glb");
      if (this.scene.isDisposed) return;
      for (const part of PARTS) shapes.get(part)!.applyToMesh(this.parts[part]);
      shapes.get("half")!.applyToMesh(this.halves.mesh);
      this.halves.arrive();
      shapes.get("log")!.applyToMesh(this.waiting);
      this.stackLogs();
    } catch (error) {
      console.warn("The woodyard did not load; there is nothing there to bump into.", error);
      for (const block of this.blocks) block.dispose();
    }
  }
}

function yardMaterial(scene: Scene): StandardMaterial {
  const material = new StandardMaterial("woodyard", scene);
  material.diffuseTexture = modelTexture(scene, "models/woodyard-colour.webp");
  material.bumpTexture = modelTexture(scene, "models/woodyard-relief.webp");
  material.invertNormalMapX = true;
  material.specularColor = Color3.Black();
  frostSurface(material);
  snowSurface(material);
  return material;
}

/** A place so far ahead of a spot and so far to the right of it. */
function ahead({ x, z, heading }: Spot, forward: number, right: number): { x: number; z: number } {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  return { x: x + sin * forward + cos * right, z: z + cos * forward - sin * right };
}

/** The ground under something long, laid along one of the map's own two directions. */
function boxRound(
  at: { x: number; z: number },
  heading: number,
  long: number,
  deep: number,
): Footprint {
  const alongX = Math.abs(Math.cos(heading)) > 0.7;
  const [halfX, halfZ] = alongX ? [long / 2, deep / 2] : [deep / 2, long / 2];
  return { minX: at.x - halfX, maxX: at.x + halfX, minZ: at.z - halfZ, maxZ: at.z + halfZ };
}

const cornersOf = ({ minX, maxX, minZ, maxZ }: Footprint) =>
  [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ] as const;

function circle({ x, z }: { x: number; z: number }, radius: number): [number, number][] {
  return Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2;
    return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
  });
}

/** A point given from the ground between his feet, in the world. */
function place(root: Vector3, heading: number, own: Vector3, out: Vector3): void {
  face(heading, own, out).addInPlace(root);
}

function face(heading: number, own: Vector3, out: Vector3): Vector3 {
  const matrix = Matrix.RotationYToRef(heading, spin);
  return Vector3.TransformCoordinatesToRef(own, matrix, out);
}
const spin = new Matrix();
