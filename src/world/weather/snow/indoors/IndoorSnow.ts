import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_HEIGHT } from "../../../../player/createPlayerBean";
import type { VillageOpenings } from "../../../openings/VillageOpenings";
import type { WeatherState } from "../../weatherState";
import { SnowCrumbs } from "../deep/SnowCrumbs";
import type { PressedSnow } from "../deep/PressedSnow";
import type { Foot } from "../deep/SnowTread";
import { HOLDS_A_PRINT } from "../snowCover";
import { DoorDraught } from "./DoorDraught";
import { FloorSnow } from "./FloorSnow";
import type { Room } from "./floorWarmth";
import { HeapMelt } from "./HeapMelt";
import { offTheSole } from "./offTheSole";

/** Share of its load a boot takes up from the snow at each step, and more the deeper. */
const PICKS_UP = 0.35;
const PICKS_UP_DEEP = 5;
/** Share of its load left on it after a step on bare floor: some fifteen prints in all. */
const KEPT = 0.86;
/** Less than this on a boot leaves nothing to see. */
const EMPTY = 0.05;
/** Seconds beside a burning fire in which most of what is on the boots melts. */
const DRIES = 40;
/** Feet higher than this over the floor are not on it. */
const OFF_THE_FLOOR = 0.4;

/** Flakes on a draught: they hang, and drift further than a kicked crumb. */
const FLAKES = { gravity: -1.3, shortest: 0.8, longest: 1.7 };

/**
 * The winter brought into the house: snow on the boots that comes off print by
 * print, and what blows in at the door. None of that is saved, like the plain
 * footprints outside. What a shovel threw in is kept with the snow outside,
 * and melts by the room's warmth (`HeapMelt`).
 */
export class IndoorSnow {
  private readonly floor: FloorSnow;
  private readonly draught: DoorDraught;
  private readonly heaps: HeapMelt;
  /** How much snow the boots hold, 0 to 1. */
  private carried = 0;

  constructor(
    scene: Scene,
    private readonly rooms: readonly Room[],
    openings: VillageOpenings,
    weather: Readonly<WeatherState>,
    private readonly eye: Vector3,
    lyingAt: (x: number, z: number) => number,
    pressed: PressedSnow,
  ) {
    this.heaps = new HeapMelt(pressed, rooms);
    this.floor = new FloorSnow(scene, rooms);
    const flakes = new SnowCrumbs(scene, "door-flakes", FLAKES);
    this.draught = new DoorDraught(openings.doors, this.floor, flakes, weather, lyingAt);
  }

  get mesh(): Mesh {
    return this.floor.mesh;
  }

  /** How many pieces lie on the floors. */
  get count(): number {
    return this.floor.count;
  }

  /** A boot has come down where this much snow stands. */
  step(foot: Foot, stood: number): void {
    if (stood >= HOLDS_A_PRINT) {
      this.carried = Math.min(1, this.carried + PICKS_UP + PICKS_UP_DEEP * stood);
      return;
    }
    if (this.carried < EMPTY) return;
    const room = this.floor.roomAt(foot.x, foot.z);
    const feet = this.eye.y - PLAYER_HEIGHT / 2;
    if (room >= 0 && feet < OFF_THE_FLOOR) this.floor.lay(offTheSole(foot, this.carried), room);
    this.carried *= KEPT;
  }

  /** Every step, once the player has moved. `inside` is the house they stand in, or -1. */
  update(seconds: number, totalHours: number, inside: number): void {
    this.heaps.update(totalHours);
    if (this.rooms[inside]?.hearth.isLit) this.carried *= Math.exp(-seconds / DRIES);
    this.draught.update(seconds, this.eye, inside);
    this.floor.update(seconds);
  }
}
