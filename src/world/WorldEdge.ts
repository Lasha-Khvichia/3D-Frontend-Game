import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { publishNotice } from "../ui/bridge";
import { clamp01 } from "./blend";
import type { Ground } from "./terrain/Ground";
import { extentSpan, type GridExtent } from "./terrain/gridExtent";

/** Metres inside the end of the height grid the player is turned round. All of it is open sea. */
const SHORT_OF_THE_END = 100;
/** How far up the beach they are put back. */
const SET_DOWN_INLAND = 12;
/** Metres either side of a point the slope of the distance to the coast is read over. */
const PROBE = 4;
/** The longest single step toward land, and the most steps tried. */
const LONGEST_STEP = 50;
const MOST_STEPS = 400;
/** Metres before that line at which a wind begins to turn a flier back, and its metres a second on the line. */
const TURNS_BACK_OVER = 80;
const TURNS_BACK_BY = 60;
const NOTICE = "You are too far from Land";
const NOTICE_SECONDS = 3.5;

type Traveller = {
  readonly bean: { readonly position: Vector3 };
  teleportTo(x: number, z: number, yaw: number): void;
};

/**
 * The edge of the world: swim out to where the world's ground ends and you
 * are put back on the nearest beach, facing the land, and told why. Whoever
 * flies there meets a wind that blows them in again (`windAt`).
 *
 * Measured from the end of the height grid and never from the coast: any
 * limit on the distance from land would close the water between two islands.
 */
export class WorldEdge {
  private readonly wind = { x: 0, z: 0 };
  private noticeLeft = 0;
  private readonly west: number;
  private readonly east: number;
  private readonly south: number;
  private readonly north: number;

  constructor(
    private readonly ground: Ground,
    extent: GridExtent,
  ) {
    const { width, depth } = extentSpan(extent);
    this.west = extent.originX + SHORT_OF_THE_END;
    this.east = extent.originX + width - SHORT_OF_THE_END;
    this.south = extent.originZ + SHORT_OF_THE_END;
    this.north = extent.originZ + depth - SHORT_OF_THE_END;
  }

  /** The wind that keeps a flier in, metres a second: none until near the line, then harder and harder. */
  windAt(x: number, z: number): Readonly<{ x: number; z: number }> {
    this.wind.x = blowsIn(x - this.west) - blowsIn(this.east - x);
    this.wind.z = blowsIn(z - this.south) - blowsIn(this.north - z);
    return this.wind;
  }

  update(seconds: number, traveller: Traveller): void {
    if (this.noticeLeft > 0) {
      this.noticeLeft -= seconds;
      if (this.noticeLeft <= 0) publishNotice("");
    }

    let { x, z } = traveller.bean.position;
    if (x > this.west && x < this.east && z > this.south && z < this.north) return;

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

/** The wind this many metres before the line. */
function blowsIn(metres: number): number {
  return TURNS_BACK_BY * clamp01(1 - metres / TURNS_BACK_OVER) ** 2;
}
