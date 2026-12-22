import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { createSoftDotTexture } from "../fire/createSoftDotTexture";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import { wetField } from "../weather/wet/wetField";

const CAPACITY = 260;

/**
 * Drops thrown up out of the water: a burst at a time, falling back under
 * real gravity. The same kind of particle as the chimneys' smoke, so the
 * first splash builds no shader.
 */
export class SplashDrops {
  private readonly drops: ParticleSystem;
  private readonly from = new Vector3();

  constructor(scene: Scene) {
    const drops = new ParticleSystem("splash-drops", CAPACITY, scene);
    drops.particleTexture = createSoftDotTexture(scene, "splash");
    drops.emitter = this.from;
    drops.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    drops.gravity = new Vector3(0, -9.8, 0);
    drops.minSize = 0.025;
    drops.maxSize = 0.085;
    drops.minLifeTime = 0.35;
    drops.maxLifeTime = 0.8;
    // Real seconds: Babylon scales this by how long the frame took.
    drops.updateSpeed = 1 / 60;
    drops.emitRate = 0;
    drops.manualEmitCount = 0;
    drops.layerMask = FINE_DETAIL_LAYER;
    drops.start();
    this.drops = drops;
  }

  /** `count` drops from a circle `radius` wide, thrown up at about `speed` and outwards at `spread`. */
  burst(at: Vector3, count: number, radius: number, speed: number, spread: number): void {
    const { drops } = this;
    this.from.copyFrom(at);
    drops.minEmitBox.set(-radius, 0, -radius);
    drops.maxEmitBox.set(radius, 0.03, radius);
    drops.direction1.set(-spread, speed * 0.5, -spread);
    drops.direction2.set(spread, speed, spread);
    this.light();
    drops.manualEmitCount = Math.max(0, drops.manualEmitCount) + Math.round(count);
  }

  /** As bright as the sky they mirror, so a splash at night does not glow. */
  private light(): void {
    const { sky, skyStrength } = wetField;
    const bright = 0.25 + 0.75 * skyStrength;
    const lit = (share: number): number => Math.min(1, share * bright + 0.08);
    this.drops.color1.set(lit(sky.r), lit(sky.g), lit(sky.b), 0.75);
    this.drops.color2.set(lit(sky.r) * 0.85, lit(sky.g) * 0.9, lit(sky.b) * 0.92, 0.5);
    this.drops.colorDead = DEAD.copyFrom(this.drops.color2);
    this.drops.colorDead.a = 0;
  }
}

const DEAD = new Color4(0, 0, 0, 0);
