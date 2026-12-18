import type { WorldName } from "../world/terrain/buildHeightGrid";

/**
 * Which world this page builds. Today's island, unless the address asks for
 * the Crescent with `?world=crescent`: it stays behind that switch until it
 * is playable, and then becomes the game.
 */
export function chosenWorld(): WorldName {
  return new URLSearchParams(window.location.search).get("world") === "crescent"
    ? "crescent"
    : "island";
}
