import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import type { Material } from "@babylonjs/core/Materials/material";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { mergeBoxes } from "../houses/mergeBoxes";
import { createFireParticles } from "./createFireParticles";
import { createSmokeParticles } from "./createSmokeParticles";
import type { Hearthstone } from "./placeHearth";

/** How fast a fire's light grows once lit, and dies once out: shares a second. */
const CATCHES = 1.6;
const DIES = 1.1;

/**
 * One fireplace: the stonework, the flames, and the smoke above the roof.
 *
 * The fire and the smoke are separate systems in separate places, because they
 * are: the flames are in a room and the smoke leaves a stack four metres above
 * it. Each is started and stopped on its own, so a fire you cannot see from
 * outside costs nothing while its smoke still marks the house.
 *
 * The player can put a fire out and light it again. Out, it has neither flames
 * nor smoke, however near anyone stands.
 */
export class Hearth {
  readonly houseName: string;
  readonly stonework: Mesh;
  readonly firePoint: Vector3;
  private readonly fire: ParticleSystem;
  private readonly smoke: ParticleSystem;
  private fireRunning = false;
  private smokeRunning = false;
  private lit = true;
  /** 0 cold to 1 burning: the light a fire gives dies down after its flames. */
  private heat = 1;

  constructor(scene: Scene, stone: Hearthstone, material: Material, texture: Texture) {
    const stonework = mergeBoxes(scene, `${stone.houseName}-hearth`, stone.stonework);
    if (!stonework) throw new Error(`${stone.houseName} hearth produced no geometry`);
    this.houseName = stone.houseName;
    stonework.material = material;
    stonework.receiveShadows = true;
    stonework.checkCollisions = true;
    this.stonework = stonework;

    // A separate invisible block, because the visible surround has to leave the
    // opening clear to see the fire through.
    const guard = CreateBox(
      `${stone.houseName}-hearth-guard`,
      { width: stone.guard.width, height: stone.guard.height, depth: stone.guard.depth },
      scene,
    );
    guard.position.set(stone.guard.x, stone.guard.y, stone.guard.z);
    guard.isVisible = false;
    guard.isPickable = false;
    guard.checkCollisions = true;
    guard.freezeWorldMatrix();

    this.firePoint = stone.firePoint;
    this.fire = createFireParticles(scene, stone.firePoint, texture);
    this.smoke = createSmokeParticles(scene, stone.smokePoint, texture);
  }

  get isLit(): boolean {
    return this.lit;
  }

  /** How brightly it lights the room, 0 to 1. */
  get glow(): number {
    return this.heat;
  }

  /** Lit or put out by hand: flames and smoke grow from nothing, or are gone. */
  setLit(lit: boolean): void {
    if (lit === this.lit) return;
    this.lit = lit;
    if (lit) {
      startCold(this.fire);
      startCold(this.smoke);
    } else {
      this.fire.stop();
      // Water takes the flames at once; what smoke is up there drifts off.
      this.fire.reset();
      this.smoke.stop();
    }
    this.fireRunning = this.smokeRunning = lit;
  }

  /** As it was left in a saved game: out, and long cold. */
  leaveCold(): void {
    this.setLit(false);
    this.heat = 0;
  }

  /** Every step: the light catches quickly, and the embers go on for a few seconds. */
  burn(seconds: number): void {
    const toward = this.lit ? 1 : 0;
    this.heat += (toward - this.heat) * Math.min(1, seconds * (this.lit ? CATCHES : DIES));
    if (!this.lit && this.heat < 0.01) this.heat = 0;
  }

  /** Flames are only worth simulating close up. */
  setFireRunning(near: boolean): void {
    const running = near && this.lit;
    if (running === this.fireRunning) return;
    this.fireRunning = running;
    if (running) this.fire.start();
    else this.fire.stop();
  }

  /** Smoke carries much further, so it runs on its own, wider leash. */
  setSmokeRunning(near: boolean): void {
    const running = near && this.lit;
    if (running === this.smokeRunning) return;
    this.smokeRunning = running;
    if (running) this.smoke.start();
    else this.smoke.stop();
  }

  get isFireRunning(): boolean {
    return this.fireRunning;
  }

  get isSmokeRunning(): boolean {
    return this.smokeRunning;
  }
}

/** Starts a system from nothing, not already burning as it does when a fire comes into reach. */
function startCold(system: ParticleSystem): void {
  const { preWarmCycles } = system;
  system.preWarmCycles = 0;
  system.start();
  system.preWarmCycles = preWarmCycles;
}
