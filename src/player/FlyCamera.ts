import type { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Ground } from "../world/terrain/Ground";
import { WITHOUT_EYES_ONLY } from "./eyesOnlyLayer";
import { MAX_PITCH } from "./PlayerController";

/** Metres a second when the camera is first taken out, and the range the wheel allows. */
const START_SPEED = 10;
const SLOWEST = 2;
const FASTEST = 50;
/** Each wheel notch multiplies or divides the speed by this. */
const WHEEL_STEP = 1.25;
/**
 * Furthest the camera may go from the player. The world is built round the
 * player, not the camera: past this, stones and trees not yet built would show.
 */
export const FLY_REACH = 150;
/** Closest the camera may come to the ground. */
const ABOVE_GROUND = 0.4;
/** How quickly the camera reaches the speed asked for, per second. */
const GRIP = 8;

/** The keys the camera reads. `PlayerInput` has them all. */
export type FlyKeys = {
  readonly forward: number;
  readonly strafe: number;
  readonly isRising: boolean;
  readonly isDiving: boolean;
};

/**
 * A camera that flies free of the player, for looking at the world.
 *
 * W A S D fly where it looks, Space goes up, Shift down, and the wheel sets
 * the speed. It passes through everything but the ground, and stays within
 * `FLY_REACH` of the player. It moves on the fixed step and is drawn between
 * the last two, like the player's own eyes, so it glides on any screen.
 */
export class FlyCamera {
  private yaw = 0;
  private pitch = 0;
  private speed = START_SPEED;
  private readonly velocity = new Vector3();
  /** Where the camera was at the last two steps. */
  private readonly was = new Vector3();
  private readonly now = new Vector3();
  private readonly offset = new Vector3();

  constructor(
    readonly camera: TargetCamera,
    private readonly ground: Ground,
    /** The player's eyes: the camera starts there and shares their field of view. */
    private readonly eyes: TargetCamera,
  ) {
    // What is in the hands is drawn over the world, and would float through it.
    camera.layerMask = WITHOUT_EYES_ONLY;
  }

  /** Takes the camera out from the player's eyes, looking the same way, standing still. */
  begin(): void {
    this.now.copyFrom(this.eyes.globalPosition);
    this.was.copyFrom(this.now);
    this.yaw = this.eyes.rotation.y;
    this.pitch = this.eyes.rotation.x;
    this.velocity.setAll(0);
    this.place(1);
  }

  /** One fixed step. `notches` is the wheel since the last step: rolled up it speeds up, down it slows. */
  update(seconds: number, keys: FlyKeys, notches: number, player: Vector3): void {
    this.speed = Math.min(FASTEST, Math.max(SLOWEST, this.speed * WHEEL_STEP ** -notches));

    // Forward is where the camera looks, up and down included; right stays level.
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);
    const cosPitch = Math.cos(this.pitch);
    const upDown = (keys.isRising ? 1 : 0) - (keys.isDiving ? 1 : 0);
    let x = keys.forward * sinYaw * cosPitch + keys.strafe * cosYaw;
    let y = -keys.forward * Math.sin(this.pitch) + upDown;
    let z = keys.forward * cosYaw * cosPitch - keys.strafe * sinYaw;
    const length = Math.hypot(x, y, z);
    if (length > 1) {
      x /= length;
      y /= length;
      z /= length;
    }

    const grip = 1 - Math.exp(-GRIP * seconds);
    this.velocity.x += (x * this.speed - this.velocity.x) * grip;
    this.velocity.y += (y * this.speed - this.velocity.y) * grip;
    this.velocity.z += (z * this.speed - this.velocity.z) * grip;

    this.was.copyFrom(this.now);
    this.now.addInPlaceFromFloats(
      this.velocity.x * seconds,
      this.velocity.y * seconds,
      this.velocity.z * seconds,
    );

    this.now.subtractToRef(player, this.offset);
    if (this.offset.length() > FLY_REACH) {
      this.offset.normalize().scaleInPlace(FLY_REACH);
      player.addToRef(this.offset, this.now);
    }
    const floor = this.ground.heightAt(this.now.x, this.now.z) + ABOVE_GROUND;
    if (this.now.y < floor) this.now.y = floor;
  }

  /** Each drawn frame: turns by the mouse (`turn`, in radians) and draws `progress` of the way between the last two steps. */
  present(progress: number, turn: { readonly x: number; readonly y: number }): void {
    this.yaw += turn.x;
    this.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, this.pitch + turn.y));
    this.place(progress);
  }

  private place(progress: number): void {
    // The menu sets the field of view on the eyes; the camera follows it.
    this.camera.fov = this.eyes.fov;
    Vector3.LerpToRef(this.was, this.now, progress, this.camera.position);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
