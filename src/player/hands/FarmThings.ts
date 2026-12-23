import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { BUCKET_HOLDS } from "../../items/itemKinds";
import type { Stack } from "../../items/slots";
import { createBucket, fillTo, type HeldBucket } from "./createBucket";
import { createSeedPouch } from "./createSeedPouch";
import { createSickle } from "./createSickle";
import { createTurnip } from "./createTurnip";
import { show, type HandPlace } from "./handPlaces";

/** Held low at the right, the hook's inside turned towards the grain. */
const SICKLE: HandPlace = {
  at: new Vector3(0.3, -0.24, 0.66),
  turn: new Vector3(0.5, 0.5, 0.35),
  scale: 0.95,
};
const BUCKET: HandPlace = {
  at: new Vector3(0.34, -0.52, 0.72),
  turn: new Vector3(0, 0.5, 0),
  scale: 0.9,
};
const POUCH: HandPlace = {
  at: new Vector3(0.26, -0.31, 0.62),
  turn: new Vector3(0.12, 0.3, -0.14),
  scale: 1,
};
const TURNIP: HandPlace = {
  at: new Vector3(0.26, -0.21, 0.6),
  turn: new Vector3(0.35, 0.2, -0.45),
  scale: 0.95,
};

/** What farming puts in the right hand: the sickle, the bucket, a pouch of any seed, a turnip. */
export class FarmThings {
  private readonly sickle: Mesh;
  private readonly bucket: HeldBucket;
  private readonly pouch: Mesh;
  private readonly turnip: Mesh;

  constructor(scene: Scene) {
    this.sickle = createSickle(scene);
    this.bucket = createBucket(scene);
    this.pouch = createSeedPouch(scene);
    this.turnip = createTurnip(scene);
  }

  /** What hangs from the camera. */
  get held(): readonly Mesh[] {
    return [this.sickle, this.bucket.mesh, this.pouch, this.turnip];
  }

  get meshes(): readonly Mesh[] {
    return [...this.held, this.bucket.water];
  }

  /** Every step: shows the one in hand, moved by `sway` and tipped forward by `tip`. */
  place(inHand: Stack, sway: Vector3, tip: number): void {
    const id = inHand?.id;
    const water = id === "water-bucket";
    show(this.sickle, id === "sickle" ? SICKLE : null, sway, tip);
    show(this.bucket.mesh, water || id === "bucket" ? BUCKET : null, sway, tip);
    const seed = id === "barley" || id === "rye" || id === "turnip-seed";
    show(this.pouch, seed ? POUCH : null, sway, tip);
    show(this.turnip, id === "turnip" ? TURNIP : null, sway, tip);
    fillTo(this.bucket.water, water ? (inHand?.count ?? 0) / BUCKET_HOLDS : 0);
  }
}
