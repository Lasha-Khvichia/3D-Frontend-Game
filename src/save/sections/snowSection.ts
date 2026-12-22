import { isSavedSnow, type SavedSnow } from "../../world/weather/snow/deep/savedSnow";
import { defineSection } from "../saveSection";

/**
 * Snow that was dug away, ploughed through or heaped up. How deep the snow
 * lies comes back from the date; what the player did to it does not. Plain
 * footprints are left out: the wind fills them within a day.
 */
export const snowSection = defineSection<SavedSnow>({
  key: "snow",
  version: 1,
  upgrades: {},
  fits: isSavedSnow,
  collect: (world) => world.snow.pressed.toSave(),
  restore: (world, data) => world.snow.pressed.fromSave(data),
});
