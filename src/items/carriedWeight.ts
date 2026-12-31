import type { Inventory } from "./Inventory";
import { itemKind } from "./itemKinds";
import { ALL_SLOTS } from "./slots";

/** Kilograms of everything in the bar, the bag, the off hand and on the belt. */
export function carriedKilos(inventory: Inventory): number {
  let kilos = 0;
  for (let slot = 0; slot < ALL_SLOTS; slot += 1) {
    const stack = inventory.at(slot);
    if (stack) kilos += stack.count * (itemKind(stack.id)?.kilos ?? 0);
  }
  return kilos;
}
