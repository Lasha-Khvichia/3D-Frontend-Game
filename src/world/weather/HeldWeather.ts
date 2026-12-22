import type { WeatherKind } from "./weatherKinds";

/** A stretch of hours the menu held one weather for. `until` is null while it is still held. */
export type HeldSpell = {
  readonly kind: WeatherKind;
  readonly from: number;
  readonly until: number | null;
};

/** Hours a finished spell is remembered: a year, past the longest a winter's snow is replayed. */
const REMEMBERED = 365 * 24;

/**
 * Every weather the menu has held, and when.
 *
 * The weather is a function of the date and is never stored, but a held one
 * is the player's doing and no date can work it out. The snow is replayed
 * from September (`SnowTrail`), so it has to know which hours were held:
 * without that, a week of held snow was gone after a reload, or had fallen
 * since September.
 */
export class HeldWeather {
  private list: HeldSpell[] = [];

  /** The weather held now, or null while the calendar runs. */
  get now(): WeatherKind | null {
    const last = this.list.at(-1);
    return last && last.until === null ? last.kind : null;
  }

  get spells(): readonly HeldSpell[] {
    return this.list;
  }

  /** The weather that was held during an hour, or null where the calendar ran. */
  during(hour: number): WeatherKind | null {
    for (let i = this.list.length - 1; i >= 0; i -= 1) {
      const { kind, from, until } = this.list[i]!;
      if (hour >= Math.floor(from) && (until === null || hour < until)) return kind;
    }
    return null;
  }

  /** Holds a kind from this hour on, or null to let the calendar run again. */
  hold(kind: WeatherKind | null, hours: number): void {
    if (kind === this.now) return;
    this.list = this.list
      .map((spell) => ({ ...spell, until: spell.until ?? hours }))
      .filter(({ from, until }) => until > from && hours - until < REMEMBERED);
    if (kind) this.list.push({ kind, from: hours, until: null });
  }

  /** The clock was put back: what was held after this hour has not happened yet. */
  rewind(hours: number): void {
    const { now } = this;
    this.list = this.list
      .filter(({ from }) => from < hours)
      .map((spell) => (spell.until === null || spell.until > hours ? cut(spell, hours) : spell));
    if (now && this.now !== now) this.list.push({ kind: now, from: hours, until: null });
  }

  restore(spells: readonly HeldSpell[]): void {
    this.list = [...spells];
  }
}

/** A spell still held stays held; a finished one ends no later than now. */
function cut(spell: HeldSpell, hours: number): HeldSpell {
  return spell.until === null ? spell : { ...spell, until: hours };
}
