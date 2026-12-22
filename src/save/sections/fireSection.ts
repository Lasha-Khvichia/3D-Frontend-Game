import { defineSection } from "../saveSection";
import { isPlainObject, isTextList } from "../shapeChecks";

type FireData = { readonly out: readonly string[] };

/** The houses whose fire was put out. Every other one burns. */
export const fireSection = defineSection<FireData>({
  key: "fires",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is FireData => isPlainObject(data) && isTextList(data.out),
  collect: (world) => ({ out: world.fires.out }),
  restore: (world, data) => world.fires.leaveOut(data.out),
});
