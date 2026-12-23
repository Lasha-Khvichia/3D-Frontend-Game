import type { Stack } from "../../items/slots";
import { STARTING_KIT } from "../../items/startingKit";
import { defineSection } from "../saveSection";
import { isPlainObject, isTextList, isWholeNumber } from "../shapeChecks";

type CarryingData = {
  readonly slots: readonly Stack[];
  readonly chosen: number;
  /** What the starting kit has handed over, so seed that was sown is not given again. */
  readonly given: readonly string[];
};

function isStack(value: unknown): value is Stack {
  if (value === null) return true;
  return (
    isPlainObject(value) &&
    typeof value.id === "string" &&
    isWholeNumber(value.count) &&
    value.count > 0
  );
}

/** Every slot the player is carrying, which of the bar is in hand, and the kit given so far. */
export const carryingSection = defineSection<CarryingData>({
  key: "carrying",
  version: 2,
  // Version 1 did not remember: whatever is not carried counts as never given.
  upgrades: { 1: (old) => (isPlainObject(old) ? { ...old, given: [] } : old) },
  fits: (data: unknown): data is CarryingData =>
    isPlainObject(data) &&
    Array.isArray(data.slots) &&
    data.slots.every(isStack) &&
    isWholeNumber(data.chosen) &&
    isTextList(data.given),
  collect: (world) => world.carrying.saved,
  restore: (world, data) => {
    world.carrying.restore(data.slots, data.chosen, data.given);
    // A save from before a thing was in the kit still gets it.
    world.carrying.topUp(STARTING_KIT);
  },
});
