import { LIES_FOR } from "../../world/creatures/Boars";
import { boarDeaths, restoreBoarDeaths } from "../../world/creatures/boarReturn";
import { defineSection } from "../saveSection";
import { isNumberRecord, isPlainObject } from "../shapeChecks";

type BoarData = { readonly deaths: Readonly<Record<string, number>> };

/** Boars killed and not yet back, by id, with the hour each died. */
export const boarSection = defineSection<BoarData>({
  key: "boars",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is BoarData => isPlainObject(data) && isNumberRecord(data.deaths),
  collect: (world) => ({ deaths: boarDeaths(world.boars.all) }),
  // After the clock, which the world was built from: a boar long dead is back.
  restore: (world, data) =>
    restoreBoarDeaths(world.boars.all, data.deaths, world.dayNight.totalHours, LIES_FOR),
});
