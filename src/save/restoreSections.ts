import type { World } from "../game/buildWorld";
import type { LoadedGame } from "./openSave";
import { SAVE_SECTIONS } from "./saveSections";

/**
 * Puts a saved game back into a freshly built world, section by section, in
 * the list's order. A section the file did not have is skipped: that system
 * keeps what a new game gives it. The clock is not here — the world was
 * already built from it.
 *
 * Call it before `showOpeningWorld`, so the first frame is the world the
 * player left rather than the one they started in.
 */
export function restoreSections(world: World, game: LoadedGame | null): void {
  if (!game) return;
  for (const section of SAVE_SECTIONS) {
    if (game.sections.has(section.key)) section.restore(world, game.sections.get(section.key));
  }
}
