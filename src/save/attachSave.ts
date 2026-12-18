import type { World } from "../game/buildWorld";
import { GameSave } from "./GameSave";
import type { OpenedSave } from "./openSave";
import { restoreSections } from "./restoreSections";
import { SaveSlots } from "./SaveSlots";

/**
 * Puts the opened save back into the freshly built world, then keeps it up to
 * date and answers the menu's slot commands. Returns the saver, which the
 * simulation step drives.
 */
export function attachSave(world: World, opened: OpenedSave): GameSave {
  restoreSections(world, opened.game);
  const save = new GameSave(world, opened);
  new SaveSlots(opened, save);
  return save;
}
