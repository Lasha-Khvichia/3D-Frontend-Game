import type { SaveSection } from "./saveSection";
import { boarSection } from "./sections/boarSection";
import { carryingSection } from "./sections/carryingSection";
import { farmSection } from "./sections/farmSection";
import { fireSection } from "./sections/fireSection";
import { playerSection } from "./sections/playerSection";
import { snowSection } from "./sections/snowSection";
import { warmthSection } from "./sections/warmthSection";
import { weatherSection } from "./sections/weatherSection";

/**
 * Every part of the saved game, in the order they are put back.
 *
 * A new system that must be remembered adds one section file under
 * `sections/` and one line here. Nothing else in the save changes.
 */
export const SAVE_SECTIONS: readonly SaveSection[] = [
  playerSection,
  farmSection,
  carryingSection,
  boarSection,
  weatherSection,
  snowSection,
  fireSection,
  warmthSection,
];

/**
 * Keys of sections that were taken out of the game. An older file's copy is
 * dropped as it is read; without the name here it would be refused as a part
 * this build does not know. Never reuse a key from this list.
 */
export const RETIRED_SECTIONS: readonly string[] = [];
