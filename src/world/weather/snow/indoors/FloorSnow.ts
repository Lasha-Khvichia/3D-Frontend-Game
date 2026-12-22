import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/thinInstanceMesh";
import type { Scene } from "@babylonjs/core/scene";
import { FINE_DETAIL_LAYER } from "../../../fineDetailLayer";
import { insideFootprint, type Footprint } from "../../../footprint";
import { createSnowLump } from "../deep/createSnowLump";

/** The most pieces lying at once, in every house together: past it the oldest go. */
const MOST = 1600;
/** Triangles in a piece are 20 times the square of this: enough for something the size of a hand. */
const SUBDIVISIONS = 3;
/** Seconds a piece lasts beside a burning fire, the more for each metre away, and how unevenly. */
const LASTS = 15;
const LASTS_PER_METRE = 2.2;
const UNEVEN = 0.25;
/** How many times longer with the fire out: in a frost, and in a thaw. */
const IN_A_FROST = 20;
const IN_A_THAW = 4;
/** The share of its life from which a piece visibly shrinks. */
const SHRINKS_FROM = 0.5;
/** Seconds of melting beside a fire between two redraws: the eye cannot follow a tenth. */
const REDRAWN_EVERY = 0.1;

/** A piece of snow on a floor. Its sizes scale a lump one metre across. */
export type Piece = {
  readonly x: number;
  readonly z: number;
  readonly wide: number;
  readonly high: number;
  readonly long: number;
  /** The way its length points, one metre long. */
  readonly towardX: number;
  readonly towardZ: number;
  /** Seconds until it is down: it is not seen before. */
  readonly lands: number;
};

/** A house, as snow on its floor knows it. */
export type Room = {
  readonly floor: Footprint;
  readonly hearth: { readonly isLit: boolean; readonly firePoint: Vector3 };
};

type Lying = { readonly piece: Piece; readonly room: number; readonly lasts: number } & {
  /** 1 as it lands, 0 melted. */
  left: number;
  lands: number;
};

/**
 * Snow lying on the floors of houses: pressed off the player's boots, and
 * blown in at an open door. A burning fire melts it in a quarter of a minute;
 * with the fire out it lies for minutes.
 *
 * All of it is one mesh and one draw call, and that mesh is drawn even with
 * nothing on any floor. Switched on by the first step indoors, its shaders
 * would be built then, and the door would freeze the game.
 */
export class FloorSnow {
  readonly mesh: Mesh;
  private readonly places = new Float32Array(MOST * 16);
  private lying: Lying[] = [];
  private melted = 0;
  private fresh = false;

  constructor(
    scene: Scene,
    private readonly rooms: readonly Room[],
    private readonly air: { readonly temperature: number },
  ) {
    this.mesh = createSnowLump(scene, "floor-snow", SUBDIVISIONS);
    this.mesh.receiveShadows = true;
    this.mesh.layerMask = FINE_DETAIL_LAYER;
    // Its own box is one lump at the origin, not where the pieces are.
    this.mesh.alwaysSelectAsActiveMesh = true;
    this.mesh.thinInstanceSetBuffer("matrix", this.places, 16, false);
    this.mesh.thinInstanceCount = 1;
  }

  /** How many pieces lie on all the floors. */
  get count(): number {
    return this.lying.length;
  }

  /** The house whose floor this is, or -1. */
  roomAt(x: number, z: number): number {
    return this.rooms.findIndex(({ floor }) => insideFootprint(floor, x, z));
  }

  lay(pieces: readonly Piece[], room: number): void {
    const fire = this.rooms[room]?.hearth.firePoint;
    if (!fire || pieces.length === 0) return;
    for (const piece of pieces) {
      const away = Math.hypot(piece.x - fire.x, piece.z - fire.z);
      const lasts = (LASTS + LASTS_PER_METRE * away) * (1 + UNEVEN * Math.random());
      this.lying.push({ piece, room, lasts, left: 1, lands: piece.lands });
    }
    if (this.lying.length > MOST) this.lying.splice(0, this.lying.length - MOST);
    this.fresh = true;
  }

  /** Every step. */
  update(seconds: number): void {
    if (this.lying.length === 0) return;
    const cold = this.air.temperature < 1 ? IN_A_FROST : IN_A_THAW;
    let quickest = 1 / cold;
    for (const one of this.lying) {
      if (one.lands > 0) {
        one.lands -= seconds;
        this.fresh = true;
        continue;
      }
      const warm = this.rooms[one.room]!.hearth.isLit ? 1 : 1 / cold;
      quickest = Math.max(quickest, warm);
      one.left -= (seconds * warm) / one.lasts;
    }
    this.melted += seconds * quickest;
    if (this.fresh || this.melted >= REDRAWN_EVERY) this.draw();
  }

  private draw(): void {
    this.lying = this.lying.filter(({ left }) => left > 0);
    this.lying.forEach((one, at) => this.place(one, at * 16));
    // Never none: a thin-instance mesh with a count of 0 is drawn once at the origin.
    const drawn = Math.max(1, this.lying.length);
    if (this.lying.length === 0) this.places.fill(0, 0, 16);
    this.mesh.thinInstanceCount = drawn;
    this.mesh.thinInstancePartialBufferUpdate("matrix", this.places.subarray(0, drawn * 16), 0);
    this.melted = 0;
    this.fresh = false;
  }

  /** Thinner before it is smaller, as snow melts from under a warm air. */
  private place({ piece, left, lands }: Lying, at: number): void {
    const stands = lands > 0 ? 0 : Math.min(1, left / SHRINKS_FROM) ** 0.7;
    const spread = Math.sqrt(stands);
    const { x, z, towardX, towardZ } = piece;
    const [wide, high, long] = [piece.wide * spread, piece.high * stands, piece.long * spread];
    const { places } = this;
    places.fill(0, at, at + 16);
    places[at] = towardZ * wide;
    places[at + 2] = -towardX * wide;
    places[at + 5] = high;
    places[at + 8] = towardX * long;
    places[at + 10] = towardZ * long;
    // Every house stands on ground laid level at nought.
    places[at + 12] = x;
    places[at + 14] = z;
    places[at + 15] = 1;
  }
}
