import { sendCommand } from "./bridge";
import { useTwoClicks } from "./useTwoClicks";

/**
 * Starts the game in this slot again from nothing: the clock, the field,
 * everything carried. Two clicks, because there is no undo. Your settings
 * and the other slots are kept.
 */
export function StartOver() {
  const { armed, click } = useTwoClicks(() => sendCommand({ type: "reset-game" }));
  return (
    <button type="button" className="menu__start-over" data-armed={armed} onClick={click}>
      {armed
        ? "Click again to wipe the clock, your field and all you carry"
        : "Start over from the first day"}
    </button>
  );
}
