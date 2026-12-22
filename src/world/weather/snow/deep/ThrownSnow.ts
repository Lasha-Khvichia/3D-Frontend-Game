import { Ray } from "@babylonjs/core/Culling/ray";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { createSnowLump, lumpWidth } from "./createSnowLump";
import type { SnowCrumbs } from "./SnowCrumbs";

const GRAVITY = -9.8;
/** Seconds after which snow that has hit nothing is let go. */
const LOST_AFTER = 6;
/** Radians a second a lump tumbles. */
const TUMBLES = 5;
/** Metres back from a wall that snow slides down. */
const OFF_THE_WALL = 0.25;

type Flight = {
  readonly mesh: Mesh;
  readonly at: Vector3;
  readonly was: Vector3;
  readonly speed: Vector3;
  volume: number;
  age: number;
};

/** Where thrown snow can land. */
export type Landing = {
  /** The top of the snow, or of the ground where none lies. */
  topAt(x: number, z: number): number;
  /** Lays it down there. */
  land(x: number, z: number, volume: number): void;
};

const solid = (mesh: AbstractMesh): boolean => mesh.checkCollisions && mesh.isEnabled();

/**
 * Snow in the air between the shovel and wherever it comes down. It flies as
 * one lump, shedding crumbs, and stops at whatever it hits first: the snow,
 * the ground, or a wall, which it slides down.
 */
export class ThrownSnow {
  /** Made at the start, so the first throw builds nothing. */
  private readonly flights: Flight[];
  private readonly ray = new Ray(new Vector3(), new Vector3(), 1);

  constructor(
    private readonly scene: Scene,
    private readonly landing: Landing,
    private readonly crumbs: SnowCrumbs,
  ) {
    this.flights = Array.from({ length: 3 }, (_, i) => {
      const mesh = createSnowLump(scene, `thrown-snow-${i}`);
      mesh.setEnabled(false);
      const nothing = { volume: 0, age: 0 };
      return { mesh, at: new Vector3(), was: new Vector3(), speed: new Vector3(), ...nothing };
    });
  }

  get meshes(): readonly Mesh[] {
    return this.flights.map(({ mesh }) => mesh);
  }

  throw(from: Vector3, speed: Vector3, volume: number): void {
    const flight = this.flights.find((one) => one.volume === 0) ?? this.flights[0]!;
    if (flight.volume > 0) this.land(flight, flight.at.x, flight.at.z);
    flight.at.copyFrom(from);
    flight.was.copyFrom(from);
    flight.speed.copyFrom(speed);
    flight.volume = volume;
    flight.age = 0;
    flight.mesh.scaling.setAll(lumpWidth(volume));
    flight.mesh.position.copyFrom(from);
    flight.mesh.setEnabled(true);
  }

  update(seconds: number): void {
    for (const flight of this.flights) {
      if (flight.volume === 0) continue;
      const { at, was, speed } = flight;
      was.copyFrom(at);
      speed.y += GRAVITY * seconds;
      at.addInPlaceFromFloats(speed.x * seconds, speed.y * seconds, speed.z * seconds);
      flight.age += seconds;
      flight.mesh.rotation.x += TUMBLES * seconds;
      if (this.hitsWall(flight)) this.land(flight, at.x, at.z);
      else if (at.y <= this.landing.topAt(at.x, at.z)) this.land(flight, at.x, at.z);
      else if (flight.age > LOST_AFTER) this.stop(flight);
      else if (Math.random() < 0.6) this.crumbs.burst(at, 1, 0.12, 0.3, 0.3, speed);
    }
  }

  /** Once per drawn frame: between the last two steps, or it judders. */
  present(progress: number): void {
    for (const { mesh, was, at, volume } of this.flights) {
      if (volume > 0) Vector3.LerpToRef(was, at, progress, mesh.position);
    }
  }

  private hitsWall({ at, was }: Flight): boolean {
    const { ray } = this;
    ray.origin.copyFrom(was);
    at.subtractToRef(was, ray.direction);
    ray.length = ray.direction.length();
    if (ray.length < 1e-6) return false;
    ray.direction.scaleInPlace(1 / ray.length);
    if (!this.scene.pickWithRay(ray, solid)?.hit) return false;
    at.copyFrom(was);
    at.x -= ray.direction.x * OFF_THE_WALL;
    at.z -= ray.direction.z * OFF_THE_WALL;
    return true;
  }

  private land(flight: Flight, x: number, z: number): void {
    const y = this.landing.topAt(x, z);
    this.landing.land(x, z, flight.volume);
    this.crumbs.burst({ x, y: y + 0.08, z }, 14 + flight.volume * 700, 0.2, 1.3, 0.9);
    this.stop(flight);
  }

  private stop(flight: Flight): void {
    flight.volume = 0;
    flight.mesh.setEnabled(false);
  }
}
