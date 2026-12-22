import { lowerTo, lump, standsOn } from "./bootPrint";
import type { PressedSnow } from "./PressedSnow";
import { PRESS_TEXEL } from "./snowSizes";
import type { LyingSnow } from "./SnowTread";

/** Cubic metres one shovelful is at most: 40 litres, about 8 kg of settled snow. */
export const SHOVELFUL = 0.04;
/** Less than this on the blade is nothing. */
const A_SCRAPING = 0.002;
/** Half the blade's width, half the length of its cut, and how far past the aim the cut lies. */
const HALF_WIDE = 0.21;
const HALF_LONG = 0.19;
/** Metres a cut's edge crumbles outward, and how steep it stands. */
const CRUMBLES = 0.12;
const EDGE = 4.5;
/** What even a careful shovel leaves on the ground. */
const LEFT_BEHIND = 0.012;
/** Thrown snow packs a little as it lands, and lies no steeper than this rise per metre. */
const PACKS = 0.85;
const HEAP_SLOPE = 0.8;
/** Metres round a landing the heap may spread. */
const HEAP_REACH = 1.2;
const TEXEL_AREA = PRESS_TEXEL * PRESS_TEXEL;
const HALVINGS = 14;
/** The most texels a heap covers: one too few here reads as no number, and the heap has no end. */
const MOST_TEXELS = (Math.ceil((2 * HEAP_REACH) / PRESS_TEXEL) + 1) ** 2;

/**
 * What a shovel does to the snow: takes the top off the snow in front of it,
 * and heaps up what is thrown.
 *
 * Every shovelful is a real volume. A cut goes down until the blade is full,
 * so deep snow comes away in a small square and thin snow has to be scraped
 * together; and what was taken lies where it was thrown, heaped no steeper
 * than loose snow can stand.
 */
export class ShovelledSnow {
  private readonly tops = new Float32Array(MOST_TEXELS);

  constructor(
    private readonly snow: PressedSnow,
    private readonly lying: LyingSnow,
  ) {}

  /** Fills the blade from the snow at a spot, `heading` the way it is pushed in. Returns cubic metres. */
  take(x: number, z: number, heading: number): number {
    const [towardX, towardZ] = [Math.sin(heading), Math.cos(heading)];
    /** Metres outside the blade's square, less than 0 within it. */
    const outside = (atX: number, atZ: number): number => {
      const along = Math.abs((atX - x) * towardX + (atZ - z) * towardZ) - HALF_LONG;
      const across = Math.abs((atX - x) * towardZ - (atZ - z) * towardX) - HALF_WIDE;
      return Math.max(along, across);
    };
    const reach = Math.hypot(HALF_WIDE, HALF_LONG) + CRUMBLES;
    let count = 0;
    let highest = 0;
    this.eachTexel(x, z, reach, (atX, atZ) => {
      if (outside(atX, atZ) > 0) return;
      const stands = standsOn(this.snow.at(atX, atZ), this.lying.liesAt(atX, atZ));
      this.tops[count] = stands;
      count += 1;
      highest = Math.max(highest, stands);
    });
    const level = this.levelFor(count, LEFT_BEHIND, highest, (top, cut) => Math.max(0, top - cut));
    const taken = this.volume(count, (top) => Math.max(0, top - level));
    if (taken < A_SCRAPING) return 0;
    this.snow.edit(x - reach, z - reach, x + reach, z + reach, (texel) => {
      const past = outside(texel.x, texel.z);
      if (past > CRUMBLES) return;
      // The blade's mark is straight; what stands beside it crumbles in, more here than there.
      const loose = lump(texel.x * 0.5, texel.z * 0.5);
      const edge = Math.max(0, past + 0.02 - 0.05 * loose) * EDGE;
      const rough = 0.02 * lump(texel.x, texel.z) * Math.min(1, level * 8);
      lowerTo(texel, this.lying.liesAt(texel.x, texel.z), level + rough + edge);
    });
    return taken;
  }

  /** Lays `volume` cubic metres of loose snow down round a spot. */
  heap(x: number, z: number, volume: number): void {
    let count = 0;
    let lowest = Infinity;
    let highest = -Infinity;
    this.eachTexel(x, z, HEAP_REACH, (atX, atZ) => {
      const top = this.topAt(atX, atZ) + Math.hypot(atX - x, atZ - z) * HEAP_SLOPE;
      this.tops[count] = top;
      count += 1;
      lowest = Math.min(lowest, top);
      highest = Math.max(highest, top);
    });
    const wanted = volume * PACKS;
    const peak = this.levelFor(
      count,
      highest + 1,
      lowest,
      (top, level) => Math.max(0, level - top),
      wanted,
    );
    this.snow.edit(x - HEAP_REACH, z - HEAP_REACH, x + HEAP_REACH, z + HEAP_REACH, (texel) => {
      const rise = peak - Math.hypot(texel.x - x, texel.z - z) * HEAP_SLOPE;
      const bed = this.lying.bedAt(texel.x, texel.z);
      const added = rise - bed - standsOn(texel, this.lying.liesAt(texel.x, texel.z));
      if (added <= 0) return;
      const lumps = 0.6 * lump(texel.x, texel.z) + 0.4 * lump(texel.x * 2.3, texel.z * 2.3);
      texel.piled += added * (0.65 + 0.7 * lumps);
    });
  }

  /** How high the snow stands here, over everything. */
  topAt(x: number, z: number): number {
    return this.lying.bedAt(x, z) + standsOn(this.snow.at(x, z), this.lying.liesAt(x, z));
  }

  /** Halves its way to the level that takes away, or adds, as much as is wanted. */
  private levelFor(
    count: number,
    most: number,
    least: number,
    amount: (top: number, level: number) => number,
    wanted = SHOVELFUL,
  ): number {
    let [enough, few] = [most, least];
    for (let pass = 0; pass < HALVINGS; pass += 1) {
      const middle = (enough + few) / 2;
      if (this.volume(count, (top) => amount(top, middle)) > wanted) enough = middle;
      else few = middle;
    }
    return few;
  }

  private volume(count: number, amount: (top: number) => number): number {
    let sum = 0;
    for (let at = 0; at < count; at += 1) sum += amount(this.tops[at]!);
    return sum * TEXEL_AREA;
  }

  private eachTexel(x: number, z: number, reach: number, visit: (x: number, z: number) => void) {
    const middle = (value: number): number => (Math.floor(value / PRESS_TEXEL) + 0.5) * PRESS_TEXEL;
    for (let atZ = middle(z - reach); atZ <= z + reach; atZ += PRESS_TEXEL) {
      for (let atX = middle(x - reach); atX <= x + reach; atX += PRESS_TEXEL) visit(atX, atZ);
    }
  }
}
