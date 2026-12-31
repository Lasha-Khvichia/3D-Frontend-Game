import type { HeldDuring } from "../../weather/snow/snowDepth";
import { cropHourAt, type CropHour } from "./cropHour";
import { CROPS, type CropId } from "./cropKinds";
import { FRESHLY_SOWN, passHour, type Growing } from "./growCrop";

/** What the player did to one square, and all of it that is saved. */
export type Sown = {
  /** The square, packed as `tilledField` packs it. */
  readonly square: number;
  readonly kind: CropId;
  /** The hour of the calendar it was sown in, and every hour it was watered in. */
  readonly sownAt: number;
  readonly watered: readonly number[];
};

/** A sown square as it stands now. */
export type Crop = Sown & { readonly now: Readonly<Growing>; readonly altitude: number };
type Plot = Crop & { sownAt: number; watered: number[]; readonly now: Growing };

/**
 * Every crop in the ground, and how each is doing.
 *
 * Only what the player did is kept: what was sown, where, when, and when it
 * was watered. How far it has grown is worked out from the weather since,
 * hour by hour, so a field walked past every day and one come back to after a
 * reload, or after the menu moved the date, are the same field.
 */
export class CropField {
  private readonly plots = new Map<number, Plot>();
  private readonly hour: CropHour = { atSea: 0, perMetre: 0, rain: 0 };
  /** The hour of the calendar everything has been grown up to. */
  private mark = Number.NaN;
  private hours = 0;
  /** Goes up whenever anything looks different, so the drawing knows. */
  changes = 0;

  /** `altitudeOf` is how high a square lies above the sea: the air is colder up there. */
  constructor(
    private readonly altitudeOf: (square: number) => number,
    private readonly heldDuring: HeldDuring,
  ) {}

  at(square: number): Crop | null {
    return this.plots.get(square) ?? null;
  }

  get all(): Iterable<Crop> {
    return this.plots.values();
  }

  /** Sows a square, now. False if something is growing there. */
  sow(square: number, kind: CropId): boolean {
    if (this.plots.has(square)) return false;
    this.put({ square, kind, sownAt: this.hours, watered: [] });
    this.changes += 1;
    return true;
  }

  /** Waters a square, now: it counts from the end of this hour, and shows at once. */
  water(square: number): void {
    this.plots.get(square)?.watered.push(this.hours);
    this.changes += 1;
  }

  /** The water a crop has, 0 to 1, with a watering in this very hour counted. */
  waterOf(crop: Crop): number {
    const last = crop.watered.at(-1);
    return last !== undefined && last >= this.mark ? 1 : crop.now.water;
  }

  /** Takes a crop out of the ground: reaped, pulled or cleared away. */
  take(square: number): void {
    if (this.plots.delete(square)) this.changes += 1;
  }

  /** Every step. Works only when the clock passes an hour, or is moved. */
  update(totalHours: number): void {
    this.hours = totalHours;
    const mark = Math.floor(totalHours);
    if (mark === this.mark) return;
    if (mark < this.mark) this.rewind(totalHours);
    // A field that was not grown yet, or was put back, starts at its first sowing.
    const from = Number.isNaN(this.mark) ? firstHour(this.plots.values(), mark) : this.mark;
    for (let hour = from; hour < mark; hour += 1) this.pass(hour);
    this.mark = mark;
    this.changes += 1;
  }

  toSave(): Sown[] {
    return [...this.plots.values()].map(({ square, kind, sownAt, watered }) => ({
      square,
      kind,
      sownAt,
      watered,
    }));
  }

  /** Puts a saved field back. The next `update` grows it to the present. */
  fromSave(sown: readonly Sown[]): void {
    this.plots.clear();
    for (const one of sown) this.put(one);
    this.mark = Number.NaN;
  }

  /** One square as it stands in a game joined to this one: grown from its sowing to now, in place of what was here. */
  setDown(sown: Sown): void {
    this.put(sown);
    const plot = this.plots.get(sown.square)!;
    for (let hour = Math.floor(sown.sownAt); hour < this.mark; hour += 1) this.pass(hour, [plot]);
    this.changes += 1;
  }

  private put(sown: Sown): void {
    const altitude = this.altitudeOf(sown.square);
    const watered = [...sown.watered];
    this.plots.set(sown.square, { ...sown, watered, altitude, now: { ...FRESHLY_SOWN } });
  }

  private pass(hour: number, plots: Iterable<Plot> = this.plots.values()): void {
    if (this.plots.size === 0) return;
    cropHourAt(hour, this.heldDuring(hour), this.hour);
    for (const plot of plots) {
      if (Math.floor(plot.sownAt) > hour) continue;
      const watered = plot.watered.some((when) => Math.floor(when) === hour);
      passHour(plot.now, CROPS[plot.kind], this.hour, plot.altitude, watered);
    }
  }

  /**
   * The clock was put back: everything is grown again from its sowing. What
   * the clock says is not sown yet counts as sown now, or it would sit in the
   * ground for a year waiting for its own day.
   */
  private rewind(totalHours: number): void {
    for (const plot of this.plots.values()) {
      plot.sownAt = Math.min(plot.sownAt, totalHours);
      plot.watered = plot.watered.filter((when) => when <= totalHours);
      Object.assign(plot.now, FRESHLY_SOWN);
    }
    this.mark = Number.NaN;
  }
}

function firstHour(plots: Iterable<Sown>, now: number): number {
  let first = now;
  for (const { sownAt } of plots) first = Math.min(first, Math.floor(sownAt));
  return first;
}
