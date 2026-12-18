import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { publishNotice } from "../ui/bridge";
import type { Ground } from "./terrain/Ground";
import { SHELF_WIDTH } from "./terrain/terrainConstants";

/**
 * How far out to sea the player may wade before being turned round.
 *
 * Short of the edge of the shelf on purpose: past the shelf the seabed drops
 * away too deep to wade, and a player stopped by deep water would be standing
 * in the sea with nothing to tell them why.
 */
const TURN_BACK_AT = -(SHELF_WIDTH - 15);
/** How far up the beach they are put back. */
const SET_DOWN_INLAND = 12;
/** Metres either side of a point the slope of the distance to the coast is read over. */
const PROBE = 4;
/** The longest single step toward land, and the most steps tried. */
const LONGEST_STEP = 50;
const MOST_STEPS = 400;
const NOTICE = "You are too far from Land";
const NOTICE_SECONDS = 3.5;

type Traveller = {
  readonly bean: { readonly position: Vector3 };
  teleportTo(x: number, z: number, yaw: number): void;
};

/**
 * The edge of the world: wade far enough out to sea and you are put back on
 * the beach, facing the land, and told why.
 *
 * Measured in distance from the coast rather than from the middle of the map,
 * so the edge follows the island's shape — the same distance out from every
 * beach, bays and headlands included.
 */
export class WorldEdge {
  private noticeLeft = 0;

  constructor(private readonly ground: Ground) {}

  update(seconds: number, traveller: Traveller): void {
    if (this.noticeLeft > 0) {
      this.noticeLeft -= seconds;
      if (this.noticeLeft <= 0) publishNotice("");
    }

    let { x, z } = traveller.bean.position;
    if (this.ground.inlandAt(x, z) > TURN_BACK_AT) return;

    // Up the slope of the distance to the coast, which leads straight to the
    // nearest beach whatever the shape of the land, until the ground is a
    // beach worth standing on.
    let facing = 0;
    for (let step = 0; step < MOST_STEPS; step += 1) {
      const inland = this.ground.inlandAt(x, z);
      if (inland >= SET_DOWN_INLAND) break;
      const towardX = this.ground.inlandAt(x + PROBE, z) - this.ground.inlandAt(x - PROBE, z);
      const towardZ = this.ground.inlandAt(x, z + PROBE) - this.ground.inlandAt(x, z - PROBE);
      const length = Math.hypot(towardX, towardZ);
      if (length === 0) break;
      const stride = Math.min(LONGEST_STEP, Math.max(1, SET_DOWN_INLAND - inland));
      x += (towardX / length) * stride;
      z += (towardZ / length) * stride;
      facing = Math.atan2(towardX, towardZ);
    }
    // Facing inland: forward is (sin yaw, cos yaw).
    traveller.teleportTo(x, z, facing);
    publishNotice(NOTICE);
    this.noticeLeft = NOTICE_SECONDS;
  }
}
