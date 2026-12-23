import { areSownSquares } from "../../world/farm/crops/savedCrops";
import type { Sown } from "../../world/farm/crops/CropField";
import { restoreTilled, tilledKeys } from "../../world/farm/tilledField";
import { defineSection } from "../saveSection";
import { isNumberList, isPlainObject } from "../shapeChecks";

type FarmData = { readonly tilled: readonly number[]; readonly sown: readonly Sown[] };

/**
 * Every square of ground that has been broken, packed one to a number, and
 * what was sown on them: which crop, when, and when it was watered. How far it
 * has grown is not here: the weather since says that (`CropField`). Put back
 * before the soil and the crops are first laid, in `showOpeningWorld`.
 */
export const farmSection = defineSection<FarmData>({
  key: "farm",
  version: 2,
  // Version 1 had soil and nothing growing in it.
  upgrades: { 1: (old) => (isPlainObject(old) ? { ...old, sown: [] } : old) },
  fits: (data: unknown): data is FarmData =>
    isPlainObject(data) && isNumberList(data.tilled) && areSownSquares(data.sown),
  collect: (world) => ({ tilled: tilledKeys(), sown: world.crops.toSave() }),
  restore: (world, data) => {
    restoreTilled(data.tilled);
    world.crops.fromSave(data.sown);
  },
});
