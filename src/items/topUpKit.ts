import type { Inventory } from "./Inventory";

export type Kit = readonly {
  readonly id: string;
  readonly slot: number;
  readonly count?: number;
}[];

/**
 * Gives each thing in the kit that was never given before: into its own slot
 * if that is free, otherwise the first free one. `given` remembers them.
 *
 * For a fresh game this places the whole kit. For a save written before a
 * thing was added to the kit — the sword came after the hoe — it hands over
 * only what is new, and moves nothing the player has arranged. Seed that was
 * sown or eaten since is not handed out again: it was given once. What finds
 * no room in a full bag is given on a later load.
 */
export function topUpKit(inventory: Inventory, kit: Kit, given: Set<string>): void {
  for (const { id, slot, count = 1 } of kit) {
    if (given.has(id)) continue;
    // A save from before gifts were remembered may well hold it already.
    const carried = inventory.countOf(id) > 0;
    if (!carried && !inventory.at(slot)) inventory.put(slot, id, count);
    else if (!carried && !inventory.add(id, count)) continue;
    given.add(id);
  }
}
