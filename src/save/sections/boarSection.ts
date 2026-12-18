import { defineSection } from "../saveSection";
import { isNumberRecord, isPlainObject } from "../shapeChecks";

type BoarData = { readonly deaths: Readonly<Record<string, number>> };

/** Boars killed and not yet back, by id, with the hour each died. */
export const boarSection = defineSection<BoarData>({
  key: "boars",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is BoarData => isPlainObject(data) && isNumberRecord(data.deaths),
  collect: (world) => ({ deaths: world.boars.deaths(world.dayNight.totalHours) }),
  // After the clock, which the world was built from: a boar long dead is back.
  restore: (world, data) => world.boars.restoreDeaths(data.deaths, world.dayNight.totalHours),
});
