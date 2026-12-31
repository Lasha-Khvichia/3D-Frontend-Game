import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { PLAYER_HEIGHT } from "./createPlayerBean";
import type { Ledge } from "./findLedge";
import { iceEdgeAhead } from "./iceEdge";
import { settleOnGround } from "./terrainFooting";
import { restingAt, type Ground } from "../world/terrain/Ground";
import { MAX_WADE_DEPTH } from "../world/terrain/terrainConstants";

/** Metres a second, swimming where you look. */
const SWIM_SPEED = 3;
/** Metres a second straight up with Space, or down with Shift. */
const UP_DOWN_SPEED = 2.5;
/** Metres a second a body with no keys held drifts back up to the surface. */
const DRIFT_UP = 0.5;
/** Feet this far under the surface float the body with its eyes 22 cm out of the water. */
const FLOAT_DEPTH = 1.4;
/** Swimming starts in water too deep to wade, once the body is in it to the chest... */
const START_SUBMERGED = 1;
/** ...and ends where the water is shallow enough to stand, or the body is mostly out of it. */
const STOP_DEPTH = MAX_WADE_DEPTH - 0.15;
const STOP_SUBMERGED = 0.8;
/** How quickly the water brings the body to the speed asked for, per second. */
const WATER_GRIP = 5;
/** How hard the body is drawn to floating height, in metres a second per metre away. */
const SURFACE_PULL = 4;
/** A body this near floating height floats up to it at this many metres a second... */
const FLOATS_WITHIN = 0.6;
const FLOATS_UP = 2;
/** ...unless it is swimming down faster than this: else a wave over the face would keep it under. */
const DIVES_FROM = 0.4;

/** The keys a stroke reads. `PlayerInput` has them all. */
export type SwimKeys = {
  readonly forward: number;
  readonly strafe: number;
  readonly isRising: boolean;
  readonly isDiving: boolean;
};

/**
 * The body in water too deep to wade: no gravity and no legs, only strokes.
 *
 * W swims where you look, up and down included. Space rises and Shift dives
 * whatever the look; with either held, the look only steers. With no keys the
 * body drifts up and floats with its eyes just out of the water, and near the
 * surface it floats up quickly unless it is diving. It never rises past that,
 * and the bed stops it at the bottom.
 *
 * All of it is swum through water that moves: a wave carries the body up,
 * forward and down again, less the deeper it dives (`Ground.waterMotionAt`).
 *
 * Ice stops it like a wall. At the surface it can be climbed (`edge`); a
 * diver has to come up in open water first.
 */
export class Swimming {
  /** Metres a second, all three ways. The controller takes it back on leaving the water. */
  readonly velocity = new Vector3();
  private swimming = false;
  /** False while a Shift held since before the swim is still down: running into a river must not dive. */
  private diveReady = false;
  private readonly move = new Vector3();
  /** The edge of the ice the body has swum up against, with its head out of the water. */
  edge: Ledge | null = null;
  /** How the water itself is moving round the body. */
  private readonly water = { x: 0, y: 0, z: 0 };

  get isSwimming(): boolean {
    return this.swimming;
  }

  /**
   * Decides whether this step is swum, with a margin either way so the edge
   * of deep water does not flicker between wading and swimming. On starting,
   * the body keeps the speed it came in with: a jump in carries on under.
   */
  takeOver(ground: Ground, bean: AbstractMesh, carried: Vector3, keys: SwimKeys): boolean {
    const { x, y, z } = bean.position;
    const depth = ground.waterDepthAt(x, z);
    const submerged = ground.waterSurfaceAt(x, z) - (y - PLAYER_HEIGHT / 2);
    const was = this.swimming;
    this.swimming = was
      ? depth >= STOP_DEPTH && submerged >= STOP_SUBMERGED
      : depth > MAX_WADE_DEPTH && submerged > START_SUBMERGED;
    if (this.swimming && !was) {
      this.velocity.copyFrom(carried);
      this.diveReady = !keys.isDiving;
    }
    return this.swimming;
  }

  /** Out of the water another way than swimming: on the broom. */
  leave(): void {
    this.swimming = false;
  }

  /** One step of swimming. Every move goes through the collision solver, as walking does. */
  stroke(seconds: number, ground: Ground, bean: AbstractMesh, look: Look, keys: SwimKeys): void {
    if (!keys.isDiving) this.diveReady = true;
    const upDown = keys.isRising ? 1 : keys.isDiving && this.diveReady ? -1 : 0;
    const speed = SWIM_SPEED * look.speedScale;
    const wish = strokeDirection(look, keys, upDown);

    const { x, y, z } = bean.position;
    const { water } = this;
    const ceiling = ground.waterSurfaceAt(x, z) - FLOAT_DEPTH;
    // The water carries the body first; the strokes are swum from there.
    const below = Math.max(0, ceiling - (y - PLAYER_HEIGHT / 2));
    ground.waterMotionAt?.(x, z, below, water);
    const feet = y - PLAYER_HEIGHT / 2 + water.y * seconds;
    const toSurface = (ceiling - feet) * SURFACE_PULL;
    const idle = upDown === 0 && keys.forward === 0;
    // Nothing asking for height floats the body; anything asking up stops at
    // the surface. Coming in from above, the body sinks back to floating.
    const asked = idle ? DRIFT_UP : upDown !== 0 ? upDown * UP_DOWN_SPEED : wish.y * speed;
    const floats = ceiling - feet < FLOATS_WITHIN && asked > -DIVES_FROM;
    const wantY =
      idle || floats
        ? Math.max(-UP_DOWN_SPEED, Math.min(floats ? Math.max(asked, FLOATS_UP) : asked, toSurface))
        : Math.min(asked, toSurface);

    const grip = 1 - Math.exp(-WATER_GRIP * seconds);
    this.velocity.x += (wish.x * speed - this.velocity.x) * grip;
    this.velocity.z += (wish.z * speed - this.velocity.z) * grip;
    this.velocity.y += (wantY - this.velocity.y) * grip;

    // The grip lags, so the last step up is cut to the surface exactly.
    let rise = this.velocity.y * seconds;
    if (rise > 0 && feet + rise > ceiling) {
      rise = Math.max(0, ceiling - feet);
      this.velocity.y = rise / seconds;
    }
    this.move.set(
      (this.velocity.x + water.x) * seconds,
      rise + water.y * seconds,
      (this.velocity.z + water.z) * seconds,
    );
    const canClimb = ceiling - feet < FLOATS_WITHIN && keys.forward > 0;
    // Held under by nothing but the edge of the ice, a body rises along it.
    if (this.meetsIce(ground, bean, canClimb) && !canClimb && upDown === 0) {
      this.move.y = Math.min(FLOATS_UP * seconds, Math.max(0, ceiling - feet));
    }
    bean.computeWorldMatrix(true);
    bean.moveWithCollisions(this.move);

    // The ground is not a collision mesh: the bed is laid under the feet here,
    // through the solver like every footing, and a dive pressing into it stops.
    if (settleOnGround(ground, bean, false, 0) !== "above" && this.velocity.y < 0) {
      this.velocity.y = 0;
    }
  }

  /** Stops the move at the edge of the ice, and keeps that edge if the body can climb out there. */
  private meetsIce(ground: Ground, bean: AbstractMesh, canClimb: boolean): boolean {
    const { move, velocity } = this;
    this.edge = null;
    const far = Math.hypot(move.x, move.z);
    if (far === 0) return false;
    const edge = iceEdgeAhead(ground, bean.position, move.x / far, move.z / far);
    if (!edge) return false;
    if (canClimb) this.edge = edge;
    move.x = 0;
    move.z = 0;
    velocity.x = 0;
    velocity.z = 0;
    return true;
  }
}

/** Where the body faces, and the travel setting. */
export type Look = { readonly yaw: number; readonly pitch: number; readonly speedScale: number };

const direction = { x: 0, y: 0, z: 0 };

/**
 * The stroke's direction, at most one long. Pitch is positive looking down.
 * With Space or Shift held the stroke is level and the key alone moves the
 * body up or down, so looking at the bed while rising still rises.
 */
function strokeDirection(look: Look, keys: SwimKeys, upDown: number): typeof direction {
  const sin = Math.sin(look.yaw);
  const cos = Math.cos(look.yaw);
  const level = upDown === 0 ? Math.cos(look.pitch) : 1;
  direction.x = keys.forward * sin * level + keys.strafe * cos;
  direction.z = keys.forward * cos * level - keys.strafe * sin;
  direction.y = upDown === 0 ? -keys.forward * Math.sin(look.pitch) : 0;
  const length = Math.hypot(direction.x, direction.y, direction.z);
  if (length > 1) {
    direction.x /= length;
    direction.y /= length;
    direction.z /= length;
  }
  return direction;
}

/** Where a body put down here stands: on the bed, or floating if the water is too deep to stand in. */
export function feetPlacedAt(ground: Ground, x: number, z: number): number {
  const bed = restingAt(ground, x, z);
  if (ground.waterDepthAt(x, z) <= MAX_WADE_DEPTH) return bed;
  return Math.max(bed, ground.waterSurfaceAt(x, z) - FLOAT_DEPTH);
}
