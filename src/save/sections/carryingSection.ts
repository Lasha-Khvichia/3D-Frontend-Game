import type { Stack } from "../../items/slots";
import { STARTING_KIT } from "../../items/startingKit";
import { defineSection } from "../saveSection";
import { isPlainObject, isWholeNumber } from "../shapeChecks";

type CarryingData = { readonly slots: readonly Stack[]; readonly chosen: number };

function isStack(value: unknown): value is Stack {
  if (value === null) return true;
  return (
    isPlainObject(value) &&
    typeof value.id === "string" &&
    isWholeNumber(value.count) &&
    value.count > 0
  );
}

/** Every slot the player is carrying, and which of the bar is in hand. */
export const carryingSection = defineSection<CarryingData>({
  key: "carrying",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is CarryingData =>
    isPlainObject(data) &&
    Array.isArray(data.slots) &&
    data.slots.every(isStack) &&
    isWholeNumber(data.chosen),
  collect: (world) => world.carrying.saved,
  restore: (world, data) => {
    world.carrying.restore(data.slots, data.chosen);
    // A save from before a thing was in the kit still gets it.
    world.carrying.topUp(STARTING_KIT);
  },
});
