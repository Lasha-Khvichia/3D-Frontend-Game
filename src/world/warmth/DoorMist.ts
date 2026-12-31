import { Color4 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Particle } from "@babylonjs/core/Particles/particle";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem";
import type { Scene } from "@babylonjs/core/scene";
import { lerp, smoothStep } from "../blend";
import { FINE_DETAIL_LAYER } from "../fineDetailLayer";
import { createSoftDotTexture } from "../fire/createSoftDotTexture";
import { wetField } from "../weather/wet/wetField";
import type { AiredRoom, HouseAir } from "./HouseAir";
import { flowAt } from "./roomFlow";

const MOST = 210;
/** Puffs a second at the mistiest, and the seconds each is seen for. */
const RATE = 48;
const LASTS = [2.6, 4.4] as const;
/** Metres from the player past which it is not made. */
const SEEN_FROM = 16;
/** Degrees outside at which breath and rooms begin to smoke, and at which they do it most. */
const MIST_FROM = 5;
const MISTIEST = -5;
/** And how much warmer it must be inside. */
const WARMER_BY = 4;
const WARMER_MOST = 16;
/** The share of it that is the cold, creeping in; the rest is the warm, going out over it. */
const COLD_SHARE = 0.65;
/** How thick a puff is at its thickest. */
const THICK = 0.085;
/** Metres a second at which the warm air climbs once it is out. */
const CLIMBS = 0.7;
/** Metres over the floor the cold is held under, and how hard. */
const LIES_UNDER = 0.35;

/**
 * Mist where the winter meets a warm room. The cold comes in along the floor,
 * or drops off a window's sill, and the damp warm air it meets turns to mist;
 * the warm goes out at the top and smokes as it climbs the wall outside.
 *
 * At the nearest opening that stands open. The same kind of particle as the
 * smoke over the chimneys: the first of it builds no shader.
 */
export class DoorMist {
  private readonly mist: ParticleSystem;
  private readonly flow = { x: 0, y: 0, z: 0 };
  private room: AiredRoom | null = null;
  private hole = -1;

  constructor(
    scene: Scene,
    private readonly houses: HouseAir,
  ) {
    const mist = new ParticleSystem("door-mist", MOST, scene);
    mist.particleTexture = createSoftDotTexture(scene, "door-mist");
    mist.emitter = new Vector3();
    mist.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    // Metres across, as it is made and as it is gone.
    mist.addSizeGradient(0, 0.3, 0.45);
    mist.addSizeGradient(1, 1.1, 1.6);
    [mist.minLifeTime, mist.maxLifeTime] = LASTS;
    mist.minAngularSpeed = -0.3;
    mist.maxAngularSpeed = 0.3;
    mist.updateSpeed = 1 / 60;
    mist.emitRate = 0;
    mist.layerMask = FINE_DETAIL_LAYER;
    // Drawn once before `carry` first colours it: until then it must not be seen.
    mist.color1 = mist.color2 = new Color4(0, 0, 0, 0);
    mist.startPositionFunction = (_, position) => this.place(position);
    mist.startDirectionFunction = (_, direction) => direction.setAll(0);
    const age = mist.updateFunction;
    mist.updateFunction = (puffs) => {
      age(puffs);
      for (const puff of puffs) this.carry(puff);
    };
    mist.start();
    this.mist = mist;
  }

  /** Every step. */
  update(eye: Vector3): void {
    this.find(eye);
    const { room, hole, houses } = this;
    const at = room?.holes[hole];
    if (!room || !at) {
      this.mist.emitRate = 0;
      return;
    }
    const cold = 1 - smoothStep(MISTIEST, MIST_FROM, houses.outside);
    const warmer = room.air.at(at.sill + at.height * 0.75) - houses.outside;
    const strength = cold * smoothStep(WARMER_BY, WARMER_MOST, warmer) * at.openShare;
    this.mist.emitRate = RATE * strength * Math.min(1, at.width);
  }

  /** The nearest opening that stands open. */
  private find(eye: Vector3): void {
    let nearest = SEEN_FROM;
    this.hole = -1;
    for (const room of this.houses.rooms) {
      for (let i = 0; i < room.holes.length; i += 1) {
        if (room.holes[i]!.openShare < 0.1) continue;
        const { centre } = room.leaves[i]!.opening;
        const away = Math.hypot(centre.x - eye.x, centre.y - eye.y, centre.z - eye.z);
        if (away >= nearest) continue;
        [nearest, this.room, this.hole] = [away, room, i];
      }
    }
  }

  private place(position: Vector3): void {
    const opening = this.room?.leaves[this.hole]?.opening;
    if (!opening) return;
    const { centre, outward, along, width, height, sill } = opening;
    const isCold = Math.random() < COLD_SHARE;
    const across = (Math.random() - 0.5) * width * 0.9;
    const out = isCold ? -0.1 * Math.random() : 0.25 + 0.1 * Math.random();
    const up = isCold ? 0.05 + 0.2 * Math.random() : height * (0.82 + 0.14 * Math.random());
    position.set(
      centre.x + along.x * across + outward.x * out,
      sill + up,
      centre.z + along.z * across + outward.z * out,
    );
  }

  private carry(puff: Particle): void {
    const { room, hole, flow } = this;
    const opening = room?.leaves[hole]?.opening;
    if (!room || !opening) return;
    const { position, direction, color, age, lifeTime } = puff;
    const { centre, outward } = opening;
    const out = (position.x - centre.x) * outward.x + (position.z - centre.z) * outward.z;
    flowAt(room, position, this.houses.outside, flow);
    if (out > 0.12) {
      // Out in the frost it is the lightest air there is.
      direction.set(flow.x * 0.5, CLIMBS, flow.z * 0.5);
    } else {
      const down = (LIES_UNDER - position.y) * 0.6;
      direction.set(flow.x, position.y > LIES_UNDER ? flow.y + down : 0.02, flow.z);
    }
    const seen = smoothStep(0, 0.4, age) * smoothStep(0, 1.1, lifeTime - age);
    const { sky, skyStrength, sunStrength } = wetField;
    const lit = Math.min(0.95, 0.24 + 0.5 * skyStrength + 0.3 * Math.min(1, sunStrength));
    const grey = (sky.r + sky.g + sky.b) / 3;
    color.set(
      lit * lerp(1, sky.r / (grey + 0.01), 0.2),
      lit,
      Math.min(1, lit * lerp(1.04, sky.b / (grey + 0.01), 0.2)),
      THICK * seen,
    );
  }
}
