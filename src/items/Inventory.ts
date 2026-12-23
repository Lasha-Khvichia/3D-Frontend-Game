import { itemKind } from "./itemKinds";
import {
  ALL_SLOTS,
  BAG_SLOTS,
  BELT,
  HOTBAR_SLOTS,
  OFF_HAND,
  slotAccepts,
  type Stack,
} from "./slots";

/**
 * What the player is carrying: a bar of eight, a bag behind it, and two places
 * a thing can be worn — the off hand and the belt.
 *
 * One flat array, because every rule about moving a thing is then the same
 * rule wherever it is moving from and to. The bar, the bag, the hand and the
 * belt are ranges of it, not separate stores.
 */
export class Inventory {
  private readonly slots: Stack[] = new Array<Stack>(ALL_SLOTS).fill(null);
  /** Which of the eight the main hand holds. */
  private chosen = 0;

  get chosenSlot(): number {
    return this.chosen;
  }

  choose(slot: number): void {
    if (slot >= 0 && slot < HOTBAR_SLOTS) this.chosen = slot;
  }

  at(slot: number): Stack {
    return this.slots[slot] ?? null;
  }

  /** What the right hand holds, or null. */
  get mainHand(): Stack {
    return this.at(this.chosen);
  }

  /** What the left hand holds, or null. */
  get offHand(): Stack {
    return this.at(OFF_HAND);
  }

  /** What hangs at the hip, or null. */
  get belt(): Stack {
    return this.at(BELT);
  }

  /** Puts so many of a thing in the bar and the bag. False, and nothing changes, if they do not fit. */
  add(id: string, count = 1): boolean {
    return this.addAll([{ id, count }]);
  }

  /**
   * Puts several things away at once, on stacks of their own kind first and
   * then in empty slots. All of them or none: half a harvest left in the air
   * is a harvest lost.
   */
  addAll(things: readonly { readonly id: string; readonly count: number }[]): boolean {
    const next = this.slots.slice();
    for (const { id, count } of things) if (!stow(next, id, count)) return false;
    next.forEach((stack, slot) => (this.slots[slot] = stack));
    return true;
  }

  /** How many of a thing are carried, wherever they are. */
  countOf(id: string): number {
    return this.slots.reduce((sum, stack) => sum + (stack?.id === id ? stack.count : 0), 0);
  }

  /** Uses up some of what the main hand holds. */
  useUp(count = 1): void {
    const held = this.mainHand;
    if (!held) return;
    const left = held.count - count;
    this.slots[this.chosen] = left > 0 ? { id: held.id, count: left } : null;
  }

  /** Turns what the main hand holds into something else: a bucket filled, or emptied. */
  turnHeldInto(id: string, count = 1): void {
    this.slots[this.chosen] = { id, count };
  }

  /** Puts one thing straight into a named slot, for a starting kit. */
  put(slot: number, id: string, count = 1): void {
    if (itemKind(id) && slotAccepts(slot, { id, count })) this.slots[slot] = { id, count };
  }

  /**
   * Swaps two slots, refusing anything the hand or belt will not hold: only a
   * lantern goes in the off hand or on the belt. A stack put down on its own
   * kind joins it, as far as there is room.
   */
  move(from: number, to: number): boolean {
    if (from === to || from < 0 || to < 0 || from >= ALL_SLOTS || to >= ALL_SLOTS) return false;
    if (!slotAccepts(to, this.at(from)) || !slotAccepts(from, this.at(to))) return false;
    const [moved, there] = [this.at(from), this.at(to)];
    const room = there && there.id === moved?.id ? itemKind(there.id)!.maxStack - there.count : 0;
    if (moved && there && room > 0) {
      const joined = Math.min(room, moved.count);
      this.slots[to] = { id: there.id, count: there.count + joined };
      const left = moved.count - joined;
      this.slots[from] = left > 0 ? { id: moved.id, count: left } : null;
      return true;
    }
    [this.slots[from], this.slots[to]] = [there, moved];
    return true;
  }

  /** Every slot, for the overlay and the save. */
  toArray(): readonly Stack[] {
    return [...this.slots];
  }

  restore(slots: readonly Stack[], chosen: number): void {
    for (let slot = 0; slot < ALL_SLOTS; slot += 1) {
      const held = slots[slot];
      this.slots[slot] = held && itemKind(held.id) ? held : null;
    }
    this.choose(chosen);
  }
}

/** Puts `count` of a thing into these slots. False if some were left over. */
function stow(slots: Stack[], id: string, count: number): boolean {
  const most = itemKind(id)?.maxStack ?? 0;
  let left = most > 0 ? count : Infinity;
  for (const wanted of [id, null]) {
    for (let slot = 0; slot < HOTBAR_SLOTS + BAG_SLOTS && left > 0; slot += 1) {
      const held = slots[slot] ?? null;
      if ((held?.id ?? null) !== wanted) continue;
      const put = Math.min(left, most - (held?.count ?? 0));
      if (put <= 0) continue;
      slots[slot] = { id, count: (held?.count ?? 0) + put };
      left -= put;
    }
  }
  return left === 0;
}
