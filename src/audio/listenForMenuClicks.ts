import { AT_HAND, DeedSound } from "./deeds/DeedSound";
import { whiteNoise } from "./noiseBuffers";
import { RecordedSounds } from "./recorded/RecordedSounds";

/** What answers a click in the overlay. */
const PRESSED = "button, input, select, [role=button]";

/**
 * A small click for every control pressed in the menus.
 *
 * It has an audio clock of its own: the game's is stopped while the menu is
 * open, which is when a menu is clicked. Made at the first click, because a
 * browser keeps sound off until then.
 */
export function listenForMenuClicks(menus: HTMLElement, volume: () => number): void {
  let play: (() => void) | null = null;
  menus.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest(PRESSED)) return;
    play ??= createClick(volume);
    play();
  });
}

function createClick(volume: () => number): () => void {
  const context = new AudioContext();
  const level = context.createGain();
  level.connect(context.destination);
  const recorded = new RecordedSounds(context, (what) => what === "click");
  const clicks = new DeedSound(context, whiteNoise(context, 1), recorded);
  return () => {
    level.gain.value = volume();
    clicks.play("click", 1, AT_HAND, level);
  };
}
