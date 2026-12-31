import type { Stride } from "../../../../player/StrideTracker";
import { lowerTo, lump, pressBoot, PRINT_REACH, standsOn, type Print } from "./bootPrint";
import type { PressedSnow } from "./PressedSnow";
import { HOLDS_A_PRINT } from "../snowCover";
import type { SnowCrumbs } from "./SnowCrumbs";

/** Seconds a boot takes to sink in: slow enough to watch the snow give way. */
const SINKS_IN = 0.2;
/** Metres each foot falls ahead of the body's middle and either side of the walk. */
const AHEAD = 0.14;
const FOOT_APART = 0.11;
/** Radians each toe points outward. */
const TOE_OUT = 0.12;
/** Snow higher than this over the feet is ploughed by the body, not stepped into. */
const WADES_FROM = 0.4;
/** Metres of broken snow left over what carries the feet, on a trench's floor: the boots print in it. */
const CRUMBLED = 0.05;
/** Half the width of the trench a body leaves, how far its edge wanders, and how steep its sides stand. */
const TRENCH = 0.3;
const WANDERS = 0.08;
const SIDES = 5;
const ROUGH_SIDES = 3;
/** The least metres a side takes from top to floor: narrower, and the sheet cannot follow it. */
const NARROWEST_SIDE = 0.16;
/** The most metres a side takes: in snow over the head the walls stand steeper, so a way through is never wider. */
const WIDEST_SIDE = 0.55;
/** How much higher a trench's floor is at its edge than down its middle, as a share of its depth. */
const HOLLOW = 0.25;
/** What is shouldered out onto the edge, as a share of the depth, and how wide it lies. */
const SHOULDERED = 0.07;
const SHOULDER_WIDTH = 0.28;

/** Metres a second loose snow is kicked forward. */
const KICKED = 0.7;
/** Metres ahead of the body's middle that the snow gives way. */
const BREAKS_AT = 0.62;
/** Crumbs a second a body breaks off, a metre of snow deep. */
const SHOVED = 260;

export type LyingSnow = {
  /** Metres that lie on untouched ground here. */
  liesAt(x: number, z: number): number;
  /** The height of the ground under it. */
  bedAt(x: number, z: number): number;
};
/** The same, and how much of it is left under the player's weight. */
export type SnowTrodden = LyingSnow & { restsAt(x: number, z: number): number };

/** Where a boot came down, and the way its toe points, one metre long. */
export type Foot = {
  readonly x: number;
  readonly z: number;
  readonly towardX: number;
  readonly towardZ: number;
};
/** Told of every boot that comes down, and the metres of snow that stood there. */
export type BootListener = (foot: Foot, stood: number) => void;

type Sinking = { readonly print: Print; age: number };

/**
 * What a body does to the snow it walks through: a boot print at every step,
 * and past knee depth a trench, with the prints in its floor.
 *
 * The prints are pressed by the same strides that are heard, over a fifth of
 * a second each, so the snow is seen to give way under the sound of it.
 */
export class SnowTread {
  private readonly sinking: Sinking[] = [];
  private right = false;
  private x = Number.NaN;
  private z = Number.NaN;
  /** Metres of loose snow the body pushed through in the last step, for its sound and its spray. */
  pushed = 0;
  /** Hears of every boot that comes down, on snow or not. */
  onBoot: BootListener = () => {};

  constructor(
    private readonly snow: PressedSnow,
    private readonly lying: SnowTrodden,
    private readonly crumbs: SnowCrumbs,
  ) {}

  /** Metres of snow standing here now, over the ground. */
  standsAt(x: number, z: number): number {
    return standsOn(this.snow.at(x, z), this.lying.liesAt(x, z));
  }

  /** A stride of the player's at this place, `heading` the way they face. */
  tread(stride: Stride, x: number, z: number, heading: number): void {
    const moved = Math.hypot(x - this.x, z - this.z);
    const forwards = stride.kind !== "land" && moved > 0.005 && moved < 1;
    const toward = forwards ? Math.atan2(x - this.x, z - this.z) : heading;
    if (stride.kind === "step") {
      this.right = !this.right;
      this.boot(x, z, toward, this.right ? 1 : -1, AHEAD);
      return;
    }
    this.boot(x, z, toward, 1, 0.02);
    this.boot(x, z, toward, -1, -0.03);
  }

  /** Every step, after the body has moved. `feet` is how high they are. */
  advance(seconds: number, x: number, z: number, feet: number): void {
    const [fromX, fromZ] = Number.isFinite(this.x) ? [this.x, this.z] : [x, z];
    this.x = x;
    this.z = z;
    // Farther than any step: the player was put here, not walked.
    const walked = Math.hypot(x - fromX, z - fromZ) < 2;
    this.plough(walked ? fromX : x, walked ? fromZ : z, x, z, feet);
    if (this.pushed > 0 && walked) this.spray(seconds, x, z, x - fromX, z - fromZ);
    for (let i = this.sinking.length - 1; i >= 0; i -= 1) {
      const boot = this.sinking[i]!;
      boot.age += seconds;
      this.sink(boot.print, Math.min(1, boot.age / SINKS_IN));
      if (boot.age >= SINKS_IN) this.sinking.splice(i, 1);
    }
  }

  /** Loose snow rolling off the front of a body that is pushing through. */
  private spray(seconds: number, x: number, z: number, moveX: number, moveZ: number): void {
    const moved = Math.hypot(moveX, moveZ);
    if (moved < 0.001) return;
    const [alongX, alongZ] = [moveX / moved, moveZ / moved];
    // Off the edge it is breaking, where the eye looks: nearer, it is below the view.
    const [atX, atZ] = [x + alongX * BREAKS_AT, z + alongZ * BREAKS_AT];
    // Over the head, no higher than the chest that pushes it.
    const y = this.lying.bedAt(atX, atZ) + Math.min(1.35, this.standsAt(atX, atZ));
    const count = SHOVED * seconds * Math.min(1, this.pushed) + Math.random();
    const on = { x: alongX * KICKED, z: alongZ * KICKED };
    this.crumbs.burst({ x: atX, y, z: atZ }, Math.floor(count), 0.26, 1.5, 0.6, on);
  }

  private boot(x: number, z: number, toward: number, side: number, ahead: number): void {
    const alongX = Math.sin(toward);
    const alongZ = Math.cos(toward);
    const footX = x + alongX * ahead + alongZ * FOOT_APART * side;
    const footZ = z + alongZ * ahead - alongX * FOOT_APART * side;
    const stood = this.standsAt(footX, footZ);
    const turned = toward + TOE_OUT * side;
    const [towardX, towardZ] = [Math.sin(turned), Math.cos(turned)];
    const foot = { x: footX, z: footZ, towardX, towardZ };
    this.onBoot(foot, stood);
    if (stood < HOLDS_A_PRINT) return;
    const rests = this.lying.restsAt(footX, footZ);
    this.sinking.push({ print: { ...foot, stood, rests }, age: 0 });
    // The foot goes in from behind, so what it kicks up flies on ahead.
    const top = this.lying.bedAt(footX, footZ) + stood;
    const kicked = 4 + 26 * Math.min(1, (stood - rests) * 2.5);
    const on = { x: alongX * KICKED, z: alongZ * KICKED };
    this.crumbs.burst({ x: footX, y: top, z: footZ }, kicked, 0.07, 1.1, 0.45, on);
  }

  private sink(print: Print, share: number): void {
    // Fast at first, then slower as the snow packs under the sole.
    const down = 1 - (1 - share) ** 2.2;
    const { x, z } = print;
    const lies = this.lying.liesAt(x, z);
    const reach = Math.min(PRINT_REACH, 0.3 + (print.stood - print.rests) / 2);
    this.snow.edit(x - reach, z - reach, x + reach, z + reach, (texel) =>
      pressBoot(texel, lies, print, down),
    );
  }

  /** Clears the way for the body along one step's move, where the snow stands too high to step into. */
  private plough(fromX: number, fromZ: number, x: number, z: number, feet: number): void {
    const bed = this.lying.bedAt(x, z);
    const over = Math.max(0, feet - bed);
    let stands = 0;
    for (const [aroundX, aroundZ] of AROUND)
      stands = Math.max(stands, this.standsAt(x + aroundX, z + aroundZ));
    this.pushed = 0;
    if (stands - over < WADES_FROM) return;
    const moveX = x - fromX;
    const moveZ = z - fromZ;
    const long = moveX * moveX + moveZ * moveZ;
    const floor = Math.max(over, this.lying.restsAt(x, z)) + CRUMBLED;
    const reach = TRENCH + WANDERS + sideOf(stands - floor) + SHOULDER_WIDTH;
    const [minX, maxX] = [Math.min(fromX, x) - reach, Math.max(fromX, x) + reach];
    const [minZ, maxZ] = [Math.min(fromZ, z) - reach, Math.max(fromZ, z) + reach];
    this.snow.edit(minX, minZ, maxX, maxZ, (texel) => {
      const t = long > 0 ? ((texel.x - fromX) * moveX + (texel.z - fromZ) * moveZ) / long : 0;
      const along = Math.min(1, Math.max(0, t));
      const away = Math.hypot(texel.x - fromX - moveX * along, texel.z - fromZ - moveZ * along);
      if (away > reach) return;
      const rough = lump(texel.x * 0.22, texel.z * 0.22);
      const outside = away - TRENCH - WANDERS * rough;
      const lies = this.lying.liesAt(texel.x, texel.z);
      const stood = standsOn(texel, lies);
      const stands = Math.min(SIDES + ROUGH_SIDES * rough, (stood - floor) / NARROWEST_SIDE);
      const steep = Math.max(stands, (stood - floor) / WIDEST_SIDE);
      const hollow = HOLLOW * Math.min(0.3, stood - floor) * Math.min(1, away / TRENCH) ** 2;
      const height = floor + hollow * (0.6 + 0.8 * rough) + Math.max(0, outside) * steep;
      if (stood > height && stood > floor) {
        this.pushed = Math.max(this.pushed, stood - height);
        lowerTo(texel, lies, height);
        return;
      }
      if (outside < 0 || stood < WADES_FROM) return;
      const edge = 1 - (outside - sideOf(stood)) / SHOULDER_WIDTH;
      if (edge <= 0 || edge > 1.2) return;
      const shouldered = SHOULDERED * Math.min(1.2, stood) * crumbs(texel.x, texel.z) * edge;
      texel.piled = Math.max(texel.piled, shouldered);
    });
  }
}

/** Metres a trench's side takes from its floor to a top this far above it. */
const sideOf = (rise: number): number => Math.min(WIDEST_SIDE, rise / SIDES);

/** Broken snow, in lumps of two sizes. */
const crumbs = (x: number, z: number): number => 0.55 * lump(x, z) + 0.45 * lump(x * 2.1, z * 2.1);

/** Where round the body the snow is measured: its middle and four places at its edge. */
const AROUND = [
  [0, 0],
  [0.4, 0],
  [-0.4, 0],
  [0, 0.4],
  [0, -0.4],
] as const;
