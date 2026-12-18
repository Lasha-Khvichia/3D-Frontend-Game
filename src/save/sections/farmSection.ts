import { restoreTilled, tilledKeys } from "../../world/farm/tilledField";
import { defineSection } from "../saveSection";
import { isNumberList, isPlainObject } from "../shapeChecks";

type FarmData = { readonly tilled: readonly number[] };

/**
 * Every square of ground that has been broken, packed one to a number. Put
 * back before the soil is first laid, which happens in `showOpeningWorld`.
 */
export const farmSection = defineSection<FarmData>({
  key: "farm",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is FarmData => isPlainObject(data) && isNumberList(data.tilled),
  collect: () => ({ tilled: tilledKeys() }),
  restore: (_world, data) => restoreTilled(data.tilled),
});
