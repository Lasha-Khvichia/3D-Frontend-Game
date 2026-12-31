import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { createPlayerBean, PLAYER_EYE_HEIGHT, PLAYER_HEIGHT } from "./createPlayerBean";
import { VIEW_DISTANCE_METRES } from "../world/distanceFog";
import { ClimbMove } from "./ClimbMove";
import { fallPastWalls } from "./fallPastWalls";
import { findLedge } from "./findLedge";
import type { PlayerInput } from "./PlayerInput";
import { isStandable } from "./standableGround";
import { steerInAir } from "./steerInAir";
import { stepOver, wasBlocked } from "./stepOver";
import { fitMoveToGround } from "./fitMoveToGround";
import { liftOntoGround, settleOnGround, slideDownhill } from "./terrainFooting";
import type { Ground } from "../world/terrain/Ground";
import { HeadBob } from "./HeadBob";
import { SmoothedEye } from "./SmoothedEye";
import { feetPlacedAt, Swimming, type Look } from "./Swimming";
import { BroomFlight } from "./flight/BroomFlight";
import type { Knocks } from "./knockHarm";
import { WITHOUT_OWN_BODY } from "./ownBodyLayer";

const WALK_SPEED = 4.5;
/** Holding Shift. About 1.8x walking, roughly a real sprint. */
const RUN_SPEED = 8;
const GRAVITY = -22;
/** Metres a second a fall gets to and no more: the air holds a body up by then. */
const FASTEST_FALL = 45;
/** How much wider the view gets at full rush, on the broom. */
const RUSH_WIDENS = 0.14;
/** The same for the rocket on top of that, and the widest the view may get, in radians. */
const THRUST_WIDENS = 0.36;
const WIDEST = 2.1;
/** Seconds the broom will not fly after lightning: a fall of about 20 m. */
const DEAD_AFTER_LIGHTNING = 1.2;
const UNTOUCHED: Readonly<Knocks> = { fall: 0, crash: 0, bolt: false };
/** Radians of turn per pixel of mouse movement. */
const LOOK_SENSITIVITY = 0.0022;
/** Furthest the view tilts up or down. The fly camera keeps the same. */
export const MAX_PITCH = (85 * Math.PI) / 180;
/** Eye position measured from the capsule's centre, not from the ground. */
const EYE_OFFSET = PLAYER_EYE_HEIGHT - PLAYER_HEIGHT / 2;
/** Slack for float noise when comparing intended fall against actual fall. */
const GROUND_EPSILON = 1e-4;
/**
 * The collision solver leaves a few millimetres between the feet and the floor,
 * so contact alternates on and off every step. Holding the flag briefly makes
 * standing still read as grounded, which is what a jump will need.
 */
const COYOTE_SECONDS = 0.12;

const JUMP_KEY = "Space";
/**
 * Upward speed at take-off. With gravity at -22 this peaks at 1.11 m, a little
 * over knee height on a 1.8 m body, and lands again after about 0.64 s.
 */
const JUMP_SPEED = 7;
/**
 * How long a jump press is remembered. Pressing Space just before landing then
 * jumps on touchdown instead of being thrown away, which is the difference
 * between a jump that feels responsive and one that feels like it missed.
 */
const JUMP_BUFFER_SECONDS = 0.12;

/**
 * Walks the bean and keeps the first-person camera in its head.
 *
 * Yaw turns the whole body, pitch only tilts the view, which is how every
 * first-person game behaves. Movement runs on the fixed step, so walking speed
 * does not change with frame rate.
 */
export class PlayerController {
  readonly bean: Mesh;
  readonly camera: TargetCamera;

  private yaw = 0;
  private pitch = 0;
  private verticalSpeed = 0;
  private grounded = false;
  private groundedTimer = 0;
  private jumpBufferTimer = 0;
  private readonly displacement = new Vector3();
  /** Where this step started, so a blocked move can be tried again from higher. */
  private readonly wasAt = new Vector3();
  /** Horizontal speed, kept between steps so a jump carries its run with it. */
  private readonly velocity = new Vector3();
  private readonly headBob = new HeadBob();
  /** The eye at the last two steps, for drawing between them. */
  private readonly eye = new SmoothedEye();
  private readonly eyeCentre = new Vector3();
  private sensitivityScale = 1;
  private invertLook = false;
  /** Set while hauling over a ledge. Nothing else moves the player meanwhile. */
  private climb: ClimbMove | null = null;
  /** Multiplies walking and running, from the settings. */
  private moveSpeedScale = 1;
  /** The share of that left by what is carried or being done with it, and by the cold. */
  private burden = 1;
  private vigour = 1;
  /** This step's horizontal move, bent to fit the ground before it is made. */
  private readonly flatMove = { x: 0, z: 0 };
  /** Takes over from the legs in water too deep to wade. */
  private readonly swim = new Swimming();
  /** Takes over from the legs on the broom. */
  readonly flight = new BroomFlight();
  /** The speed carried into the water or onto the broom, all three ways. */
  private readonly carried = new Vector3();
  /** The hardest the body met anything since last asked. */
  private readonly knocks: Knocks = { fall: 0, crash: 0, bolt: false };
  private fieldOfView = 0.8;
  /** The share the view is wider by just now. */
  private widened = 0;
  private motion = 1;
  private readonly look = { yaw: 0, pitch: 0, speedScale: 1 };
  /** This frame's mouse turn, in radians. */
  private readonly turn = { x: 0, y: 0 };

  constructor(
    private readonly scene: Scene,
    private readonly input: PlayerInput,
    private readonly ground: Ground,
  ) {
    this.bean = createPlayerBean(scene);
    this.camera = new TargetCamera("player-camera", new Vector3(0, PLAYER_EYE_HEIGHT, 0), scene);
    this.camera.minZ = 0.1;
    this.camera.maxZ = VIEW_DISTANCE_METRES;
    // The eyes glide between steps and the body stands at the newest, so at
    // speed the eyes fall behind it: they never draw it.
    this.camera.layerMask = WITHOUT_OWN_BODY;

    // Required because the head bob writes rotation.z. Babylon only refreshes a
    // camera's up vector when rotation.z CHANGES, and it bakes the yaw and pitch
    // of that moment into it. The bob's roll settles to exactly zero in the air,
    // so the up vector froze and every mouse movement after that rolled the
    // horizon over. Deriving it from the rotation every frame is exact.
    this.camera.updateUpVectorFromRotation = true;
    this.syncCamera();
    this.eye.settle();
  }

  /** Multiplies the base look speed. 1 is the built-in feel. */
  setLookSensitivity(scale: number): void {
    this.sensitivityScale = Math.max(0.05, scale);
  }

  /** Multiplies walking and running speed, for crossing a big map quickly. */
  setMoveSpeedScale(scale: number): void {
    this.moveSpeedScale = Math.max(0.1, scale);
  }

  /** Slows walking to this share while the hands are full or at work. */
  setBurden(share: number): void {
    this.burden = share;
  }

  /** Slows walking and running to this share in a body stiff with cold. */
  setVigour(share: number): void {
    this.vigour = share;
  }

  get vigourLeft(): number {
    return this.vigour;
  }

  /** Puts the player somewhere else entirely, standing still and facing `yaw`. */
  teleportTo(x: number, z: number, yaw: number): void {
    this.climb = null;
    this.flight.end();
    Object.assign(this.knocks, UNTOUCHED);
    this.velocity.set(0, 0, 0);
    this.verticalSpeed = 0;
    this.yaw = yaw;
    this.bean.rotation.y = yaw;
    this.bean.position.set(x, feetPlacedAt(this.ground, x, z) + PLAYER_HEIGHT / 2, z);
    this.bean.computeWorldMatrix(true);
    this.groundedTimer = COYOTE_SECONDS;
    this.grounded = true;
    this.syncCamera();
    this.eye.settle();
  }

  /** Lifts the feet out of snow that was not there before the clock was moved. No step runs while paused. */
  riseOutOfSnow(): void {
    if (this.isFlying || this.isSwimming || this.isClimbing) return;
    if (!liftOntoGround(this.ground, this.bean)) return;
    this.syncCamera();
    this.eye.settle();
  }

  setInvertLook(invert: boolean): void {
    this.invertLook = invert;
  }

  /** How much the view moves of itself: the bob of walking, and the lean and rush of flying. */
  setHeadBobStrength(strength: number): void {
    this.motion = strength;
    this.headBob.setStrength(strength);
  }

  /** The view's height in radians, before speed widens it. */
  setFieldOfView(radians: number): void {
    this.fieldOfView = radians;
    this.camera.fov = radians;
  }

  /**
   * Thrown back by a blow, away along (`awayX`, `awayZ`).
   *
   * The player is lifted off the ground with the speed, so the air carries it:
   * on the ground the legs set the speed every step and would cancel a shove
   * at once. The move still goes through the collision solver like any other,
   * so a blow can never put you inside a wall or a stone.
   */
  knockBack(awayX: number, awayZ: number, speed: number, lift: number): void {
    const length = Math.hypot(awayX, awayZ) || 1;
    this.flight.end();
    this.velocity.x = (awayX / length) * speed;
    this.velocity.z = (awayZ / length) * speed;
    this.verticalSpeed = lift;
    this.grounded = false;
  }

  get isGrounded(): boolean {
    return this.grounded;
  }

  get isClimbing(): boolean {
    return this.climb !== null;
  }

  get isSwimming(): boolean {
    return this.swim.isSwimming;
  }

  get isFlying(): boolean {
    return this.flight.isFlying;
  }

  /** Metres a second of air past the ears, flying or falling. */
  get airSpeed(): number {
    if (this.isFlying) return this.flight.velocity.length();
    if (this.grounded || this.climb || this.isSwimming) return 0;
    return Math.max(0, -this.verticalSpeed);
  }

  /** Onto the broom, from the ground or out of a fall; or off it, wherever that is. */
  toggleBroom(): void {
    if (this.isFlying) return this.flight.end();
    if (this.climb) return;
    this.carried.set(this.velocity.x, this.verticalSpeed, this.velocity.z);
    this.flight.begin(this.carried, this.readLook(), this.input);
    if (this.isFlying) this.swim.leave();
  }

  /** Lightning: the broom drops out of the air, and will not fly for a while. */
  strikeDown(): void {
    this.flight.kill(DEAD_AFTER_LIGHTNING);
    this.knocks.bolt = true;
  }

  /** The hardest knocks since the last call, written into `out`. */
  takeKnocks(out: Knocks): void {
    Object.assign(out, this.knocks);
    Object.assign(this.knocks, UNTOUCHED);
  }

  /**
   * Once per drawn frame, after the steps: turns the view by the mouse and
   * places the camera `progress` of the way between the last two steps.
   *
   * The mouse is read here, not in the step, so turning is as smooth as the
   * screen. Looking around stays free during a climb too: taking the mouse
   * away to play a cinematic fights the player's hand.
   */
  present(progress: number): void {
    this.applyLook();
    this.eye.place(this.camera, progress, this.yaw, this.pitch);
    this.camera.fov = Math.min(WIDEST, this.fieldOfView * (1 + this.widened));
  }

  update(fixedDeltaSeconds: number): void {
    if (this.climb) {
      this.advanceClimb(fixedDeltaSeconds);
      this.syncCamera();
      return;
    }

    const { rush, thrust } = this.flight;
    const wider = (rush * RUSH_WIDENS + thrust * THRUST_WIDENS) * this.motion;
    this.widened += (wider - this.widened) * (1 - Math.exp(-2 * fixedDeltaSeconds));
    if (this.isFlying) {
      this.applyFlight(fixedDeltaSeconds);
      this.syncCamera();
      return;
    }
    this.flight.rest(fixedDeltaSeconds);

    this.carried.set(this.velocity.x, this.verticalSpeed, this.velocity.z);
    if (this.swim.takeOver(this.ground, this.bean, this.carried, this.input)) {
      this.applyStroke(fixedDeltaSeconds);
      this.syncCamera();
      return;
    }

    this.applyJump(fixedDeltaSeconds);
    this.applyMovement(fixedDeltaSeconds);
    this.syncCamera();
  }

  /**
   * Moves the player along the scripted path, then hands control back with no
   * vertical speed, so a vault that ends in the air simply falls.
   */
  private advanceClimb(seconds: number): void {
    this.climb?.advance(seconds, this.bean.position);
    // Fed no distance: the bob is driven by ground covered, and a climb would
    // read to it as a sprint.
    this.headBob.advance(seconds, 0, false);
    if (!this.climb?.isDone) return;
    this.climb = null;
    this.verticalSpeed = 0;
    this.velocity.set(0, 0, 0);
    this.groundedTimer = 0;
    this.grounded = false;
  }

  /**
   * Deep water: strokes instead of legs, jumps and gravity. The speed is
   * handed back to the legs each step, so climbing out onto a bank, or
   * floating off a ledge, carries on from it. Ice has no bank: the body hauls
   * itself out over the edge.
   */
  private applyStroke(seconds: number): void {
    this.swim.stroke(seconds, this.ground, this.bean, this.readLook(), this.input);
    if (this.swim.edge) this.climb = new ClimbMove(this.bean.position, this.swim.edge);
    const { velocity } = this.swim;
    this.velocity.set(velocity.x, 0, velocity.z);
    this.verticalSpeed = velocity.y;
    this.jumpBufferTimer = 0;
    this.groundedTimer = 0;
    this.grounded = false;
    this.headBob.advance(seconds, 0, false);
  }

  /**
   * On the broom. Its speed is handed back to the legs each step, so stepping
   * off, being knocked off, or dropping into water carries on from it.
   */
  private applyFlight(seconds: number): void {
    const { flight } = this;
    const end = flight.fly(seconds, this.ground, this.bean, this.readLook(), this.input);
    this.knocks.crash = Math.max(this.knocks.crash, flight.hit);
    this.velocity.set(flight.velocity.x, 0, flight.velocity.z);
    this.verticalSpeed = flight.velocity.y;
    if (end !== "aloft") flight.end();
    // Space rises here. Stepping off with it down must not jump.
    this.jumpBufferTimer = 0;
    this.groundedTimer = 0;
    this.grounded = false;
    this.headBob.advance(seconds, 0, false);
  }

  private readLook(): Look {
    this.look.yaw = this.yaw;
    this.look.pitch = this.pitch;
    this.look.speedScale = this.moveSpeedScale;
    return this.look;
  }

  /**
   * Runs before movement so the take-off speed is spent on this step, and reads
   * the grounded flag left by the previous step, which is what coyote time is
   * there to keep honest.
   */
  private applyJump(seconds: number): void {
    if (this.input.consumePress(JUMP_KEY)) {
      this.jumpBufferTimer = JUMP_BUFFER_SECONDS;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - seconds);
    }

    if (this.jumpBufferTimer <= 0) return;

    // A ledge beats a jump, and works in mid-air too: jumping at a wall and
    // grabbing the top of it is the point of the move.
    const ledge = findLedge(this.scene, this.bean, this.yaw, this.ground);
    if (ledge) {
      this.climb = new ClimbMove(this.bean.position, ledge);
      this.jumpBufferTimer = 0;
      return;
    }

    if (!this.grounded) return;

    // Snow that has hold of the legs takes most of a jump, or all of it.
    const { x, y, z } = this.bean.position;
    this.verticalSpeed = JUMP_SPEED * (this.ground.jumpAt?.(x, z, y - PLAYER_HEIGHT / 2) ?? 1);
    this.jumpBufferTimer = 0;
    // Spend the coyote grace too, or the buffered press could fire twice.
    this.groundedTimer = 0;
    this.grounded = false;
  }

  private applyLook(): void {
    const turn = this.takeTurn();
    this.yaw += turn.x;
    this.pitch = Math.min(MAX_PITCH, Math.max(-MAX_PITCH, this.pitch + turn.y));
    this.bean.rotation.y = this.yaw;
  }

  /**
   * The mouse's movement since it was last taken, as radians of turn, with
   * the player's own sensitivity and inversion. The fly camera turns by it
   * too, so both feel the same. The same object every time.
   */
  takeTurn(): { readonly x: number; readonly y: number } {
    const look = this.input.takeLook();
    const speed = LOOK_SENSITIVITY * this.sensitivityScale;
    this.turn.x = look.x * speed;
    this.turn.y = (this.invertLook ? -look.y : look.y) * speed;
    return this.turn;
  }

  private applyMovement(seconds: number): void {
    // With yaw 0 the body faces +z, so forward is (sin, 0, cos) and right is
    // (cos, 0, -sin).
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const forward = this.input.forward;
    const strafe = this.input.strafe;

    let moveX = forward * sin + strafe * cos;
    let moveZ = forward * cos - strafe * sin;
    // Walking two directions at once must not be faster than walking one.
    const length = Math.hypot(moveX, moveZ);
    if (length > 1) {
      moveX /= length;
      moveZ /= length;
    }

    // On the ground the legs set the speed outright, which is what makes
    // walking feel immediate. In the air there are no legs to push with, so the
    // speed carried off the ground is kept and only nudged.
    if (this.grounded) {
      const pace = this.input.isRunning ? RUN_SPEED : WALK_SPEED;
      const groundSpeed = pace * this.moveSpeedScale * this.burden * this.vigour;
      this.velocity.x = moveX * groundSpeed;
      this.velocity.z = moveZ * groundSpeed;
    } else {
      steerInAir(this.velocity, moveX, moveZ, seconds);
    }

    this.verticalSpeed = Math.max(-FASTEST_FALL, this.verticalSpeed + GRAVITY * seconds);
    const { x, y, z } = this.bean.position;
    if (this.verticalSpeed < 0 && this.ground.slowFall) {
      const feet = y - PLAYER_HEIGHT / 2;
      this.verticalSpeed = -this.ground.slowFall(x, z, feet, -this.verticalSpeed, seconds);
    }
    const falling = -this.verticalSpeed;

    this.flatMove.x = this.velocity.x * seconds;
    this.flatMove.z = this.velocity.z * seconds;
    fitMoveToGround(this.ground, this.bean, this.flatMove);
    this.displacement.set(this.flatMove.x, this.verticalSpeed * seconds, this.flatMove.z);

    // moveWithCollisions starts from the world matrix, not from .position. The
    // simulation step runs before the render, so without this the matrix is a
    // frame stale and the collision solver works from the wrong place.
    this.bean.computeWorldMatrix(true);

    this.wasAt.copyFrom(this.bean.position);
    const beforeX = this.bean.position.x;
    const beforeY = this.bean.position.y;
    const beforeZ = this.bean.position.z;
    this.bean.moveWithCollisions(this.displacement);

    // Falling freely, the actual drop equals the intended one. Anything less
    // means the floor got in the way, once a wall has been ruled out.
    const actualDrop = fallPastWalls(this.bean, this.displacement, beforeY);
    let floorStoppedTheFall =
      this.verticalSpeed < 0 && actualDrop > this.displacement.y + GROUND_EPSILON;

    // Caught on something low. The solver has no step of its own, so a kerb a
    // few centimetres high stops a sprint dead unless the move is retried from
    // above it.
    const gotThisFar = Math.hypot(this.bean.position.x - beforeX, this.bean.position.z - beforeZ);
    if (this.grounded && wasBlocked(this.displacement, gotThisFar)) {
      const stoppedAt = this.bean.position.clone();
      // A step is only taken onto something that can be stood on. Without
      // that, a player facing a rock face could stair-step 40 cm at a time
      // straight up it, and the slope limit would mean nothing.
      if (stepOver(this.scene, this.bean, this.wasAt, this.displacement, gotThisFar)) {
        if (isStandable(this.scene, this.bean)) floorStoppedTheFall = true;
        else this.bean.position.copyFrom(stoppedAt);
      }
    }

    // The ground is not a collision mesh; the feet are put on it here. Glued
    // down only while nothing else is holding the player up, or crossing a
    // bridge would pull them through the deck onto the riverbed below.
    const travelled = Math.hypot(this.bean.position.x - beforeX, this.bean.position.z - beforeZ);
    const glued = this.grounded && !floorStoppedTheFall && this.verticalSpeed <= 0;
    const underfoot = settleOnGround(this.ground, this.bean, glued, travelled);
    if (underfoot !== "above") {
      floorStoppedTheFall = true;
      this.verticalSpeed = 0;
    }
    if (floorStoppedTheFall) this.knocks.fall = Math.max(this.knocks.fall, falling);
    if (underfoot === "steep") slideDownhill(this.ground, this.bean, this.velocity, seconds);

    // Something stopping the fall is not the same as somewhere to stand. A
    // slope steeper than a player could get purchase on gives no footing, so it
    // brakes nothing and the player slides until they are off it.
    const footing =
      floorStoppedTheFall &&
      (underfoot === "walkable" ||
        ((underfoot === "above" || underfoot === "onMesh") && isStandable(this.scene, this.bean)));

    // Standing still has to mean standing still. Babylon's solver has no
    // friction: on a slope it answers the downward push of gravity by sliding
    // the player along the face, so a roof carries you off itself at 4 cm a
    // second with your hands off the keys. Nothing asked for that movement, so
    // it is given back. Walking up or down a slope is untouched, because that
    // movement was asked for.
    const askedToMove = this.displacement.x !== 0 || this.displacement.z !== 0;
    if (footing && !askedToMove) {
      this.bean.position.x = beforeX;
      this.bean.position.z = beforeZ;
    }

    if (footing) {
      this.verticalSpeed = 0;
      this.groundedTimer = COYOTE_SECONDS;
    } else {
      this.groundedTimer = Math.max(0, this.groundedTimer - seconds);
    }
    this.grounded = this.groundedTimer > 0;

    // Distance actually covered, not distance asked for: walking into a wall
    // must stop the bob rather than keep it cycling on the spot.
    const coveredX = this.bean.position.x - beforeX;
    const coveredZ = this.bean.position.z - beforeZ;
    this.headBob.advance(seconds, Math.hypot(coveredX, coveredZ), this.grounded);
  }

  /** Records this step's eye, and puts the camera there for anything reading it before the draw. */
  private syncCamera(): void {
    const bob = this.headBob;
    this.eyeCentre.copyFrom(this.bean.position);
    this.eyeCentre.y += EYE_OFFSET + bob.verticalOffset;
    const roll = bob.roll + this.flight.lean.roll * this.motion;
    this.eye.record(this.eyeCentre, bob.lateralOffset, roll);
    this.eye.place(this.camera, 1, this.yaw, this.pitch);
  }
}
