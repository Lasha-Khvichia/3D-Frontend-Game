import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { PlacedOpening } from "../../../houses/placeOpenings";
import type { WeatherState } from "../../weatherState";
import type { SnowCrumbs } from "../deep/SnowCrumbs";
import type { FloorSnow, Piece } from "./FloorSnow";

/** Metres from the player past which nobody sees what blows in. */
const SEEN_FROM = 14;
/** Seconds a gust lasts, and the least between two at one door. */
const GUST = 1.1;
const BETWEEN = 4;
/** Metres of snow outside from which a gust carries all it can. */
const PLENTY = 0.08;
/** Flakes in the air and pieces on the floor, a second at full strength. */
const FLAKES = 170;
const PIECES = 260;
/** One in so many is a handful of powder: pieces in it, how wide, and how near the door it stays. */
const POWDER = 0.035;
const HANDFUL = 12;
const HANDFUL_WIDE = 0.13;
const POWDER_WITHIN = 0.9;
/** Metres a second the flakes come in, and how far in they settle. */
const SPEED = 1.7;
const FURTHEST = 2.4;

type Draught = {
  readonly door: { readonly isOpen: boolean; readonly opening: PlacedOpening };
  readonly room: number;
  wasOpen: boolean;
  /** Seconds since its last gust began. */
  since: number;
};

/**
 * Snow blown in at a door: a gust as it swings open or as the player comes
 * through, off the snow lying outside, and a steady drift for as long as it
 * stands open while snow is falling, the more with the wind behind it.
 */
export class DoorDraught {
  private readonly draughts: Draught[];
  private inside = -1;

  constructor(
    doors: readonly Draught["door"][],
    private readonly floor: FloorSnow,
    private readonly flakes: SnowCrumbs,
    private readonly weather: Readonly<WeatherState>,
    private readonly lyingAt: (x: number, z: number) => number,
  ) {
    this.draughts = doors.map((door) => {
      const { centre, outward } = door.opening;
      const room = floor.roomAt(centre.x - outward.x, centre.z - outward.z);
      return { door, room, wasOpen: false, since: Infinity };
    });
  }

  /** Every step. `inside` is the house the player stands in, or -1. */
  update(seconds: number, player: Vector3, inside: number): void {
    const cameIn = inside !== this.inside ? inside : -1;
    this.inside = inside;
    for (const draught of this.draughts) {
      const { door, room } = draught;
      draught.since += seconds;
      const opened = door.isOpen && !draught.wasOpen;
      draught.wasOpen = door.isOpen;
      if ((opened || (door.isOpen && room === cameIn)) && draught.since > BETWEEN)
        draught.since = 0;
      if (!door.isOpen || room < 0) continue;
      const { centre } = door.opening;
      if (Math.hypot(centre.x - player.x, centre.z - player.z) > SEEN_FROM) continue;
      const strength = this.strengthAt(door.opening, draught.since < GUST);
      if (strength > 0.02) this.blow(seconds, door.opening, room, strength);
    }
  }

  private strengthAt({ centre, outward }: PlacedOpening, gust: boolean): number {
    const { form, precipitation, wind, heading } = this.weather;
    const falling = form === "snow" ? precipitation : 0;
    // The wind blows towards `heading`: straight in when that is against the way out.
    const behind = -(Math.sin(heading) * outward.x + Math.cos(heading) * outward.z);
    const drift = falling * Math.min(1, wind / 9) * (0.08 + 0.3 * Math.max(0, behind));
    if (!gust) return drift;
    const lies = this.lyingAt(centre.x + outward.x * 2, centre.z + outward.z * 2);
    return Math.min(1, drift + 0.3 * falling + Math.min(1, lies / PLENTY));
  }

  private blow(seconds: number, opening: PlacedOpening, room: number, strength: number): void {
    const { centre, outward, along, width, height } = opening;
    const across = (Math.random() - 0.5) * width * 0.7;
    const from = {
      x: centre.x + along.x * across + outward.x * 0.2,
      y: Math.random() * height * 0.85,
      z: centre.z + along.z * across + outward.z * 0.2,
    };
    const toward = { x: -outward.x * SPEED, z: -outward.z * SPEED };
    this.flakes.burst(from, atRandom(FLAKES * strength * seconds), 0.12, 0.35, 0.45, toward);
    for (let i = atRandom(PIECES * strength * seconds); i > 0; i -= 1) {
      this.floor.lay(settled(opening), room);
    }
  }
}

/** A whole number that comes to `mean` over many steps. */
const atRandom = (mean: number): number => Math.floor(mean + Math.random());

/**
 * What comes to rest past the door, most of it near and fanning out further in:
 * a speck, or a handful of powder. One wide piece in place of a handful has a
 * hard edge, and reads as a flat stone.
 */
function settled({ centre, outward, along, width }: PlacedOpening): Piece[] {
  const powder = Math.random() < POWDER;
  const into = (powder ? POWDER_WITHIN : FURTHEST) * Math.random() ** 2;
  const across = (Math.random() - 0.5) * (width * 0.95 + into * 0.5);
  const x = centre.x - outward.x * into + along.x * across;
  const z = centre.z - outward.z * into + along.z * across;
  const lands = 0.25 + into / SPEED;
  if (!powder) return [flake(x, z, 0.006 + 0.028 * Math.random() ** 3, 0.6, lands)];
  return Array.from({ length: HANDFUL }, () => {
    // Thickest in the middle, with loose bits round it.
    const out = HANDFUL_WIDE * Math.random() ** 1.5;
    const turn = Math.random() * Math.PI * 2;
    const size = 0.012 + 0.05 * (1 - out / HANDFUL_WIDE) * Math.random();
    return flake(x + Math.sin(turn) * out, z + Math.cos(turn) * out, size, 0.35, lands);
  });
}

/** `flat` is its height against its width. */
function flake(x: number, z: number, size: number, flat: number, lands: number): Piece {
  const turn = Math.random() * Math.PI * 2;
  return {
    x,
    z,
    wide: size,
    high: size * flat * (0.7 + 0.6 * Math.random()),
    long: size * (0.7 + 0.9 * Math.random()),
    towardX: Math.sin(turn),
    towardZ: Math.cos(turn),
    lands,
  };
}
