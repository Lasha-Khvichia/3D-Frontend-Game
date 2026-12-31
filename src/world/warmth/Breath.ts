import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import { lerp, smoothStep } from "../blend";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import { createSoftDotTexture } from "../fire/createSoftDotTexture";
import { wetField } from "../weather/wet/wetField";

const MOST = 60;
/** Degrees at which breath begins to show, and at which it shows most. */
const SHOWS_FROM = 8;
const SHOWS_MOST = -6;
/** Seconds from one breath to the next at rest and running, and those that one goes on for. */
const AT_REST = 4.2;
const RUNNING = 1.7;
const GOES_ON = 0.6;
/** Puffs a second while it does. */
const PUFFS = 26;
/** Metres a second it leaves the mouth at, and climbs at. */
const BLOWN = 0.55;
const CLIMBS = 0.28;
/** Metres in front of the eyes and under them. */
const AHEAD = 0.3;
const UNDER = 0.13;
const THICK = 0.1;

/** The player's breath in cold air: warm and damp, so it turns to mist and climbs away. */
export class Breath {
  private readonly breath: ParticleSystem;
  private readonly mouth = new Vector3();
  private readonly colour = new Color4();
  private since = 0;

  constructor(scene: Scene) {
    const breath = new ParticleSystem("breath", MOST, scene);
    breath.particleTexture = createSoftDotTexture(scene, "breath");
    breath.emitter = this.mouth;
    breath.minEmitBox = new Vector3(-0.02, -0.02, -0.02);
    breath.maxEmitBox = new Vector3(0.02, 0.02, 0.02);
    breath.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    // Metres across, as it leaves the mouth and as it is gone.
    breath.addSizeGradient(0, 0.06);
    breath.addSizeGradient(1, 0.3, 0.45);
    breath.minLifeTime = 0.8;
    breath.maxLifeTime = 1.6;
    breath.gravity = new Vector3(0, CLIMBS, 0);
    breath.updateSpeed = 1 / 60;
    breath.emitRate = 0;
    breath.layerMask = FINE_DETAIL_LAYER;
    breath.start();
    this.breath = breath;
  }

  /**
   * Every step. `effort` is 0 standing to 1 running, and `moving` the speed the
   * body goes at: breath is left behind by it. `shows` is false with no air to
   * breathe into, under water or on a broom at speed.
   */
  update(
    seconds: number,
    eyes: Vector3,
    facing: Vector3,
    temperature: number,
    effort: number,
    shows: boolean,
  ): void {
    const { breath, mouth, colour } = this;
    this.since += seconds;
    if (this.since > lerp(AT_REST, RUNNING, effort)) this.since = 0;
    const cold = 1 - smoothStep(SHOWS_MOST, SHOWS_FROM, temperature);
    const breathes = shows && cold > 0.02 && this.since < GOES_ON;
    breath.emitRate = breathes ? PUFFS : 0;
    if (!breathes) return;
    eyes.addToRef(facing.scaleToRef(AHEAD, mouth), mouth);
    mouth.y -= UNDER;
    breath.direction1.copyFrom(facing).scaleInPlace(BLOWN * 0.7);
    breath.direction2.copyFrom(facing).scaleInPlace(BLOWN * 1.3);
    breath.direction1.y -= 0.12;
    breath.direction2.y += 0.06;
    const { skyStrength, sunStrength } = wetField;
    const lit = Math.min(0.95, 0.26 + 0.5 * skyStrength + 0.3 * Math.min(1, sunStrength));
    colour.set(lit, lit, Math.min(1, lit * 1.03), THICK * cold);
    breath.color1.copyFrom(colour);
    breath.color2.copyFrom(colour);
    breath.colorDead.set(lit, lit, lit, 0);
  }
}
