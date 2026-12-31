import { isSavedSnow, type SavedSnow } from "../../world/weather/snow/deep/savedSnow";
import { defineSection } from "../saveSection";
import { quarterLevels } from "./quarterLevels";

/**
 * Snow that was dug away, ploughed through or heaped up. How deep the snow
 * lies comes back from the date; what the player did to it does not. Plain
 * footprints are left out: the wind fills them within a day.
 */
export const snowSection = defineSection<SavedSnow>({
  key: "snow",
  version: 2,
  // Version 1 counted snow in eighths of a millimetre, which could not hold a month's fall.
  upgrades: { 1: quarterLevels },
  fits: isSavedSnow,
  collect: (world) => world.snow.pressed.toSave(),
  restore: (world, data) => world.snow.pressed.fromSave(data),
});
