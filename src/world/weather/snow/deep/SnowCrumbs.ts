import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { createSoftDotTexture } from "../../../fire/createSoftDotTexture";
import { FINE_DETAIL_LAYER } from "../../../fineDetailLayer";
import { wetField } from "../../wet/wetField";

const CAPACITY = 700;

/** Metres a second along the ground. */
type Drift = { readonly x: number; readonly z: number };
const STILL: Drift = { x: 0, z: 0 };

/** How it falls: metres a second gained each second, and the seconds it is seen for. */
type Fall = { readonly gravity: number; readonly shortest: number; readonly longest: number };
const KICKED_UP: Fall = { gravity: -5.5, shortest: 0.35, longest: 0.9 };

/**
 * Loose snow in the air: kicked up by a boot, shouldered aside by a body,
 * spilling off a shovel, blown in at a door. It falls slower than water does, so it hangs for a
 * moment. The same kind of particle as the splashes: the first one builds no
 * shader.
 */
export class SnowCrumbs {
  private readonly crumbs: ParticleSystem;
  private readonly from = new Vector3();

  constructor(scene: Scene, name = "snow-crumbs", fall = KICKED_UP) {
    const crumbs = new ParticleSystem(name, CAPACITY, scene);
    crumbs.particleTexture = createSoftDotTexture(scene, name);
    crumbs.emitter = this.from;
    crumbs.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    crumbs.gravity = new Vector3(0, fall.gravity, 0);
    crumbs.minSize = 0.01;
    crumbs.maxSize = 0.05;
    crumbs.minLifeTime = fall.shortest;
    crumbs.maxLifeTime = fall.longest;
    // Real seconds: Babylon scales this by how long the frame took.
    crumbs.updateSpeed = 1 / 60;
    crumbs.emitRate = 0;
    crumbs.manualEmitCount = 0;
    crumbs.layerMask = FINE_DETAIL_LAYER;
    crumbs.start();
    this.crumbs = crumbs;
  }

  /**
   * `count` crumbs from a circle `radius` wide, thrown up at about `speed` and
   * outwards at `spread`, and carried along `toward`.
   */
  burst(
    at: Readonly<{ x: number; y: number; z: number }>,
    count: number,
    radius: number,
    speed: number,
    spread: number,
    toward: Drift = STILL,
  ): void {
    const { crumbs } = this;
    this.from.set(at.x, at.y, at.z);
    crumbs.minEmitBox.set(-radius, 0, -radius);
    crumbs.maxEmitBox.set(radius, 0.04, radius);
    crumbs.direction1.set(toward.x - spread, speed * 0.3, toward.z - spread);
    crumbs.direction2.set(toward.x + spread, speed, toward.z + spread);
    this.light();
    crumbs.manualEmitCount = Math.max(0, crumbs.manualEmitCount) + Math.round(count);
  }

  /** As bright as the snow it came from, and white: a crumb in the sky's own blue looks like water. */
  private light(): void {
    const { sky, skyStrength, sunStrength } = wetField;
    const grey = (sky.r + sky.g + sky.b) / 3;
    const lit = (share: number): number => {
      const fromSky = (0.75 * grey + 0.25 * share) * skyStrength;
      return Math.min(1, 0.05 + 0.5 * fromSky + 0.62 * Math.min(1, sunStrength));
    };
    this.crumbs.color1.set(lit(sky.r), lit(sky.g), lit(sky.b), 1);
    this.crumbs.color2.set(lit(sky.r) * 0.9, lit(sky.g) * 0.92, lit(sky.b) * 0.96, 0.85);
    const { r, g, b } = this.crumbs.color2;
    this.crumbs.colorDead.set(r, g, b, 0);
  }
}
