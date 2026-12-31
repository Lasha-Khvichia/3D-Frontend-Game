import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Particle } from "@babylonjs/core/Particles/particle";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import { clamp01, lerp, smoothStep } from "../blend";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import { createSoftDotTexture } from "../fire/createSoftDotTexture";
import type { AiredRoom, HouseAir } from "./HouseAir";
import { flowAt } from "./roomFlow";

const MOST = 150;
/** Specks a second, and the seconds each is seen for. */
const RATE = 15;
const LASTS = [6, 11] as const;
/** The share that starts over the fire, where most of them rise. */
const AT_THE_FIRE = 0.3;
/** Metres from the floor to the highest a speck starts. */
const HIGHEST = 3.1;
/** Metres each speck strays by itself, and how bright it is at its best. */
const STRAYS = 0.035;
/** Metres from the eye under which a speck is not seen, and from which it is seen whole. */
const TOO_NEAR = 0.45;
const NEAR = 1.1;
const BRIGHT = 0.5;
/** Degrees at which a speck is wholly blue, and wholly amber. */
const COLD = 2;
const WARM = 21;
/** Degrees between the layers from which their own difference is what shows. */
const LAYERED = 5;

/**
 * Dust in the firelight, carried by the room's own air: up over the fire,
 * along under the roof, down the far wall and back over the floor. Amber
 * where it is warm and blue where it is cold, so the two layers can be seen.
 *
 * Only in the house the player stands in, and the same kind of particle as
 * the flames, which are drawn before the game opens: it builds no shader.
 */
export class RoomDust {
  private readonly dust: ParticleSystem;
  private readonly flow = { x: 0, y: 0, z: 0 };
  private room: AiredRoom | null = null;
  private readonly eye = new Vector3();

  constructor(
    scene: Scene,
    private readonly houses: HouseAir,
  ) {
    const dust = new ParticleSystem("room-dust", MOST, scene);
    dust.particleTexture = createSoftDotTexture(scene, "room-dust");
    dust.emitter = new Vector3();
    dust.blendMode = ParticleSystem.BLENDMODE_ONEONE;
    dust.minSize = 0.012;
    dust.maxSize = 0.026;
    [dust.minLifeTime, dust.maxLifeTime] = LASTS;
    // Real seconds: Babylon scales this by how long the frame took.
    dust.updateSpeed = 1 / 60;
    dust.emitRate = 0;
    dust.layerMask = FINE_DETAIL_LAYER;
    // Drawn once before `carry` first colours it: until then it must not be seen.
    dust.color1 = dust.color2 = new Color4(0, 0, 0, 0);
    dust.startPositionFunction = (_, position) => this.place(position);
    dust.startDirectionFunction = (_, direction) => direction.setAll(0);
    const age = dust.updateFunction;
    dust.updateFunction = (specks) => {
      age(specks);
      for (const speck of specks) this.carry(speck);
    };
    dust.start();
    this.dust = dust;
  }

  /** Every step. `inside` is the house the player stands in, or -1. */
  update(inside: number, eye: Vector3): void {
    this.eye.copyFrom(eye);
    const room = this.houses.rooms[inside] ?? null;
    if (room !== this.room) this.dust.reset();
    this.room = room;
    this.dust.emitRate = room ? RATE : 0;
  }

  private place(position: Vector3): void {
    if (!this.room) return;
    const { footprint, hearth, across } = this.room;
    if (Math.random() < AT_THE_FIRE && hearth.glow > 0.3) {
      const { x, y, z } = hearth.firePoint;
      const [out, side] = [0.35 + 0.35 * Math.random(), Math.random() - 0.5];
      position.set(
        x + across.x * out + across.z * side,
        y + 0.5 * Math.random(),
        z + across.z * out + across.x * side,
      );
      return;
    }
    // A footprint is as wide as the house outside: past the walls nothing of it is seen.
    const [x, z] = [0.1 + 0.8 * Math.random(), 0.1 + 0.8 * Math.random()];
    position.set(
      lerp(footprint.minX, footprint.maxX, x),
      0.03 + HIGHEST * Math.random() ** 1.3,
      lerp(footprint.minZ, footprint.maxZ, z),
    );
  }

  /** The air's own way at the speck, and the colour of how warm it is there. */
  private carry(speck: Particle): void {
    const { room, flow } = this;
    if (!room) return;
    const { position, direction, color, age, lifeTime, id } = speck;
    flowAt(room, position, this.houses.outside, flow);
    const stray = age * 0.9 + id;
    direction.set(
      flow.x + STRAYS * Math.sin(stray),
      flow.y + STRAYS * Math.sin(stray * 1.3 + 2) - 0.012,
      flow.z + STRAYS * Math.cos(stray * 1.1),
    );
    if (position.y < 0.04) direction.y = Math.max(0.01, direction.y);
    const { low, high } = room.air;
    const here = room.air.at(position.y);
    const layer = high > low ? (here - low) / (high - low) : 0.5;
    const warm = lerp(
      clamp01((here - COLD) / (WARM - COLD)),
      layer,
      0.7 * smoothStep(0, LAYERED, high - low),
    );
    const near = smoothStep(TOO_NEAR, NEAR, Vector3.Distance(position, this.eye));
    const seen = BRIGHT * near * smoothStep(0, 1, age) * smoothStep(0, 1.5, lifeTime - age);
    color.set(lerp(0.3, 1, warm), lerp(0.55, 0.6, warm), lerp(1, 0.22, warm), 1).scaleInPlace(seen);
  }
}
