import { insideFootprint } from "../../../footprint";
import type { PressedSnow, SnowBlock } from "../deep/PressedSnow";
import { BLOCK_METRES } from "../deep/snowSizes";
import { meltShare, shineOn, type Room } from "./floorWarmth";

/** Metres a heap sinks in an hour on a warm floor: a whole shovelful is gone in under two. */
const SINKS = 0.16;
/** How many times faster it goes right beside a burning fire. */
const BY_THE_FIRE = 3;
/** Hours between two looks for new heaps: half a real second. */
const LOOKS_EVERY = 0.01;
/** Lower than this on a floor is wet, not snow. */
const GONE = 0.004;

type Heaped = { readonly block: SnowBlock; readonly room: Room; since: number };

/**
 * Snow thrown or dropped on the floor of a house, and what the warmth of the
 * room does to it. Outside a heap lives by the weather (`PressedSnow.pass`);
 * under a roof it is the air on the floor that melts it, and the fire.
 *
 * One block of 1.6 m a step is worked on, by the hours since its last turn.
 * So a night slept melts what a night would.
 */
export class HeapMelt {
  private heaped: Heaped[] = [];
  private turn = 0;
  private lookedAt = Number.NaN;

  constructor(
    private readonly snow: PressedSnow,
    private readonly rooms: readonly Room[],
  ) {}

  /** Every step. */
  update(totalHours: number): void {
    const passed = totalHours - this.lookedAt;
    if (!(passed >= 0 && passed < LOOKS_EVERY)) this.look(totalHours);
    if (this.heaped.length === 0) return;
    this.turn = (this.turn + 1) % this.heaped.length;
    this.melt(this.heaped[this.turn]!, totalHours);
  }

  /** Finds the blocks that lie on a floor. Those known already keep the hour of their last turn. */
  private look(totalHours: number): void {
    const known = new Map(this.heaped.map((one) => [one.block, one]));
    const before = Number.isFinite(this.lookedAt)
      ? Math.min(this.lookedAt, totalHours)
      : totalHours;
    this.lookedAt = totalHours;
    this.heaped = [];
    if (this.snow.size === 0) return;
    for (const room of this.rooms) {
      const { minX, maxX, minZ, maxZ } = room.floor;
      for (let row = blockOf(minZ); row <= blockOf(maxZ); row += 1) {
        for (let column = blockOf(minX); column <= blockOf(maxX); column += 1) {
          const block = this.snow.blockAt(column, row);
          if (block) this.heaped.push(known.get(block) ?? { block, room, since: before });
        }
      }
    }
  }

  private melt(one: Heaped, totalHours: number): void {
    const { block, room } = one;
    const hours = totalHours - one.since;
    one.since = totalHours;
    if (!(hours > 0)) return;
    const byAir = meltShare(room.airOnFloor());
    const { firePoint, isLit } = room.hearth;
    const { minX, maxX, minZ, maxZ } = room.floor;
    const [left, top] = [block.column * BLOCK_METRES, block.row * BLOCK_METRES];
    this.snow.edit(
      Math.max(minX, left),
      Math.max(minZ, top),
      Math.min(maxX, left + BLOCK_METRES - 0.001),
      Math.min(maxZ, top + BLOCK_METRES - 0.001),
      (texel) => {
        if (texel.piled === 0 || !insideFootprint(room.floor, texel.x, texel.z)) return;
        const away = Math.hypot(texel.x - firePoint.x, texel.z - firePoint.z);
        const warm = Math.max(byAir, isLit ? BY_THE_FIRE * shineOn(away) : 0);
        const left = texel.piled - SINKS * warm * hours;
        texel.piled = left > GONE ? left : 0;
      },
    );
  }
}

const blockOf = (metres: number): number => Math.floor(metres / BLOCK_METRES);
