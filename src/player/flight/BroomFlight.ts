import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { lerp } from "../../world/blend";
import type { Ground } from "../../world/terrain/Ground";
import { MAX_WADE_DEPTH, SEA_LEVEL } from "../../world/terrain/terrainConstants";
import { PLAYER_HEIGHT } from "../createPlayerBean";
import type { Look, SwimKeys } from "../Swimming";
import { settleOnGround } from "../terrainFooting";
import { cushionRise, surfaceAt } from "./airCushion";
import { BroomLean } from "./BroomLean";
import {
  climbLeft,
  driftOf,
  paceAsked,
  paceEase,
  rushOf,
  thrustOf,
  type Gear,
} from "./broomSpeeds";

/** Metres a second of the hop off the ground. */
const HOPS = 4.5;
/** How quickly the broom turns its speed to where it is pointed, per second. */
const TURNS = 3;
/** Metres a second it rises and falls by itself, and how often: it is never quite still. */
const BREATHES = 0.14;
const BREATHS = 1.7;
/** Seconds after take-off before touching the ground is a landing, and the pace it must be under. */
const ALOFT_AFTER = 0.6;
const LANDS_BELOW = 5;
/** Metres a second down that means to land on what is under it. */
const COMING_DOWN = -0.5;
/** Metres a second lost to a wall before it counts as stopped by it. */
const STOPPED_BY = 1;
/** Seconds a dive toward the lowest air is stopped in. */
const STOPS_SINKING_IN = 0.5;
/** How loud the rocket is as it is lit, against its loudest. */
const JUST_LIT = 0.35;
/** How quickly the air cushion lifts it over a rise, per second. */
const LIFTS = 20;
/** Metres a second it can be lifted at. A side steeper than that slows it, this quickly, per second. */
const LIFTED_AT_MOST = 170;
const HELD_BACK = 14;
/** Metres a second at which it goes through the speed of sound, and under which it can do it again. */
const SOUND = 320;
const UNDER_SOUND = 260;
/** Seconds of flying a rocket is kept short of the end of the world by, and the pace it always has left. */
const SHORT_OF_THE_END = 1.5;
const ALWAYS_LEFT = 30;
/** Metres under water at which the rider is in it, and swims: not while still coming up out of it. */
const SOAKED = 0.7;

/** The air round the rider: how it carries them, metres a second, and what it does to the broom. */
export type Air = {
  x: number;
  y: number;
  z: number;
  /** Radians the gusts throw the broom over. */
  roll: number;
  /** Share of its speed the rain takes. */
  drag: number;
};

/** The keys a flight reads: a swimmer's, and the two that make it faster. `PlayerInput` has them all. */
export type FlightKeys = SwimKeys & {
  /** Alt held. */
  readonly isHurrying: boolean;
  /** Z or X pressed since last asked. */
  takeRocketKey(): boolean;
};

const STILL_AIR: Readonly<Air> = { x: 0, y: 0, z: 0, roll: 0, drag: 0 };

/** How a step of flying ended: still in the air, feet on something, or in the water. */
export type FlightEnd = "aloft" | "landed" | "soaked";

/**
 * The body on a broom: no legs and no gravity, only speed.
 *
 * W flies where you look. A dive gathers speed and keeps it for a while; a
 * climb costs it. A and D drift, Space rises, Shift sinks, S brakes, and with
 * no key held it coasts to a stop and hangs in the air. Alt makes all of it
 * faster, and Z with Alt down lights the rocket, which burns until Alt is let
 * go. The air itself carries it as well (`air`), which in a storm is faster
 * than it can fly.
 *
 * Every move goes through the collision solver, as walking does, and the
 * ground is laid under the feet the same way. How hard it ran into something
 * is `hit`.
 */
export class BroomFlight {
  /** Metres a second through the air, without what the air adds. */
  readonly velocity = new Vector3();
  readonly air: Air = { ...STILL_AIR };
  readonly lean = new BroomLean();
  /** Metres of air under the feet, down to the ground or the water. */
  clearance = 0;
  /** Metres a second at which this step ran into something. */
  hit = 0;
  /** Whether this step lit the rocket, and whether it went through the speed of sound. */
  lit = false;
  boomed = false;
  /** Metres to the end of the world the way it is going. */
  room = Infinity;
  /** The lowest the air lets it down to, metres: past the end of the ground there is only that. */
  floor = -Infinity;
  /** Seconds since take-off. */
  aloft = 0;
  /** Flights since the game was opened. */
  flights = 0;
  private flying = false;
  private gear: Gear = "plain";
  private pastSound = false;
  private pace = 0;
  private dead = 0;
  /** False while a Shift held since before the flight is still down: running into it must not sink it. */
  private sinkReady = false;
  private readonly move = new Vector3();
  private readonly slope = { x: 0, z: 0 };

  get isFlying(): boolean {
    return this.flying;
  }

  /** The broom answers nobody for a while after lightning. */
  get isDead(): boolean {
    return this.dead > 0;
  }

  /** 0 to 1: how fast it feels. */
  get rush(): number {
    return this.flying ? rushOf(this.velocity.length()) : 0;
  }

  /** 0 to 1: how hard the rocket pushes. */
  get thrust(): number {
    return this.flying ? thrustOf(this.velocity.length()) : 0;
  }

  /** 0 with the rocket out; lit, from a third of its roar up to all of it at full push. */
  get burning(): number {
    return this.isRocket ? lerp(JUST_LIT, 1, this.thrust) : 0;
  }

  get isRocket(): boolean {
    return this.flying && this.gear === "rocket";
  }

  /** Takes off with the speed the body already has, so a fall is caught and a run carries on. */
  begin(carried: Vector3, look: Look, keys: SwimKeys): void {
    if (this.dead > 0) return;
    this.flying = true;
    this.flights += 1;
    this.aloft = 0;
    this.gear = "plain";
    this.lit = this.boomed = this.pastSound = false;
    this.sinkReady = !keys.isDiving;
    this.velocity.copyFrom(carried);
    if (this.velocity.y > -1) this.velocity.y = Math.max(this.velocity.y, HOPS);
    const ahead = carried.x * Math.sin(look.yaw) + carried.z * Math.cos(look.yaw);
    this.pace = Math.max(0, ahead);
    Object.assign(this.air, STILL_AIR);
    this.lean.face(look.yaw, look.pitch);
  }

  end(): void {
    this.flying = false;
  }

  /** Struck: it drops out of the air, and will not fly for this long. */
  kill(seconds: number): void {
    this.flying = false;
    this.dead = seconds;
  }

  /** A step on foot, in the water or falling. */
  rest(seconds: number): void {
    this.dead = Math.max(0, this.dead - seconds);
    this.lean.rest(seconds);
  }

  fly(
    seconds: number,
    ground: Ground,
    bean: AbstractMesh,
    look: Look,
    keys: FlightKeys,
  ): FlightEnd {
    this.aloft += seconds;
    this.hit = 0;
    this.changeGear(keys);
    if (!keys.isDiving) this.sinkReady = true;
    const upDown = keys.isRising ? 1 : keys.isDiving && this.sinkReady ? -1 : 0;
    this.steer(seconds, look, keys, upDown, bean.position.y - SEA_LEVEL);
    this.breakSound();

    const { velocity, air, move } = this;
    this.rideCushion(seconds, ground, bean);
    const { x, y, z } = bean.position;
    move.set(velocity.x + air.x, velocity.y + air.y, velocity.z + air.z).scaleInPlace(seconds);
    bean.computeWorldMatrix(true);
    bean.moveWithCollisions(move);
    this.stopAtWalls(bean.position.x - x, bean.position.z - z, seconds);
    let onSomething = false;
    const short = (bean.position.y - y - move.y) / seconds;
    if (move.y < 0 && short > 0.01) {
      // A roof or a branch is landed on by coming down to it, never by brushing it.
      onSomething = velocity.y < COMING_DOWN;
      this.hit = Math.max(this.hit, short);
      velocity.y = Math.max(velocity.y, 0);
    }
    if (settleOnGround(ground, bean, false, 0) !== "above") {
      onSomething = true;
      this.glanceOffGround(ground, bean, seconds);
    }
    return this.endOf(ground, bean, onSomething && upDown <= 0);
  }

  private changeGear(keys: FlightKeys): void {
    const wasRocket = this.gear === "rocket";
    const lights = keys.takeRocketKey();
    if (!keys.isHurrying) this.gear = "plain";
    else if (wasRocket || lights) this.gear = "rocket";
    else this.gear = "fast";
    this.lit = this.gear === "rocket" && !wasRocket;
  }

  /** Lifts a rocket over what lies ahead, and holds it back where that rises faster than it can. */
  private rideCushion(seconds: number, ground: Ground, bean: AbstractMesh): void {
    const { velocity } = this;
    const held = (this.floor - bean.position.y) / STOPS_SINKING_IN;
    const least = Math.max(held, cushionRise(ground, bean.position, velocity, this.pace));
    if (least > LIFTED_AT_MOST) {
      const share = (LIFTED_AT_MOST / least) ** (1 - Math.exp(-HELD_BACK * seconds));
      this.pace *= share;
      velocity.x *= share;
      velocity.z *= share;
    }
    if (velocity.y < least) velocity.y += (least - velocity.y) * (1 - Math.exp(-LIFTS * seconds));
  }

  /** Once each time it goes through the speed of sound. */
  private breakSound(): void {
    const speed = this.velocity.length();
    this.boomed = !this.pastSound && speed > SOUND;
    if (this.boomed) {
      this.pastSound = true;
      this.lean.jolt();
    } else if (speed < UNDER_SOUND) {
      this.pastSound = false;
    }
  }

  /** Brings the speed to what the keys and the look ask for. */
  private steer(
    seconds: number,
    look: Look,
    keys: SwimKeys,
    upDown: number,
    altitude: number,
  ): void {
    const { yaw, pitch, speedScale } = look;
    const { gear } = this;
    const asked = paceAsked(gear, keys.forward, pitch, speedScale, this.air.drag);
    const ease = paceEase(gear, keys.forward, asked, this.pace);
    this.pace += (asked - this.pace) * (1 - Math.exp(-ease * seconds));
    // The wind at the end of the world turns a broom back, but would never stop a rocket.
    this.pace = Math.min(this.pace, Math.max(ALWAYS_LEFT, this.room / SHORT_OF_THE_END));
    this.lean.fly(seconds, look, this.pace, keys.strafe, upDown, this.air.roll, this.thrust);

    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const level = Math.cos(pitch) * this.pace;
    const drift = driftOf(gear);
    const side = keys.strafe * drift;
    const breath = Math.sin(this.aloft * BREATHS) * BREATHES;
    const rise = -Math.sin(pitch) * this.pace + upDown * drift + breath;
    const grip = 1 - Math.exp(-TURNS * seconds);
    const { velocity } = this;
    velocity.x += (sin * level + cos * side - velocity.x) * grip;
    velocity.y += (Math.min(rise, climbLeft(altitude)) - velocity.y) * grip;
    velocity.z += (cos * level - sin * side - velocity.z) * grip;
  }

  /** A wall takes the speed it stopped. */
  private stopAtWalls(wentX: number, wentZ: number, seconds: number): void {
    const wanted = Math.hypot(this.move.x, this.move.z);
    const went = Math.hypot(wentX, wentZ);
    const lost = (wanted - went) / seconds;
    if (lost < STOPPED_BY) return;
    this.hit = lost;
    this.velocity.x = wentX / seconds - this.air.x;
    this.velocity.z = wentZ / seconds - this.air.z;
    this.pace *= went / wanted;
  }

  /** The ground takes the speed that went into it, and leaves what runs along it. */
  private glanceOffGround(ground: Ground, bean: AbstractMesh, seconds: number): void {
    const { slope, velocity, move } = this;
    ground.slopeAt(bean.position.x, bean.position.z, slope);
    const long = Math.hypot(slope.x, 1, slope.z);
    const [nx, ny, nz] = [-slope.x / long, 1 / long, -slope.z / long];
    const into = -(move.x * nx + move.y * ny + move.z * nz) / seconds;
    if (into <= 0) return;
    this.hit = Math.max(this.hit, into);
    velocity.addInPlaceFromFloats(nx * into, ny * into, nz * into);
  }

  private endOf(ground: Ground, bean: AbstractMesh, touching: boolean): FlightEnd {
    const { x, y, z } = bean.position;
    const feet = y - PLAYER_HEIGHT / 2;
    const depth = ground.waterDepthAt(x, z);
    this.clearance = feet - surfaceAt(ground, x, z);
    if (this.aloft < ALOFT_AFTER) return "aloft";
    if (depth > MAX_WADE_DEPTH && this.clearance < -SOAKED) return "soaked";
    const slow = Math.hypot(this.velocity.x, this.velocity.z) < LANDS_BELOW;
    return touching && slow ? "landed" : "aloft";
  }
}
