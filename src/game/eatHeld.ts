import { itemKind } from "../items/itemKinds";
import { FULL_HEALTH } from "../player/Health";
import { cropOfSeed } from "../world/farm/crops/cropKinds";
import type { World } from "./buildWorld";

/**
 * The left button with food in hand: eats one, when there is health to get
 * back. Returns the line to show, or an empty string.
 *
 * The last grain is kept: there is nowhere to buy seed yet, so eating it
 * would end that crop for good.
 */
export function eatHeld({ carrying, health, blackout, sound }: World): string {
  const kind = carrying.inHand ? itemKind(carrying.inHand) : null;
  if (!kind?.food || health.current >= FULL_HEALTH || blackout.out) return "";
  if (cropOfSeed(kind.id) && carrying.inventory.countOf(kind.id) <= 1) {
    return "Keep the last of it to sow";
  }
  if (carrying.clicked) {
    health.heal(kind.food);
    carrying.useUp();
    carrying.dip();
    sound.deed("eat");
  }
  return "Click  eat it";
}
