import { useEffect, useState } from "react";

/** Seconds the second click is waited for before the button settles again. */
const ARMED_FOR_MS = 4000;

/**
 * For actions with no undo: the first click only asks, and a second within
 * four seconds does it. Returns whether it is waiting, and the click handler.
 */
export function useTwoClicks(action: () => void): { armed: boolean; click: () => void } {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), ARMED_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);
  return { armed, click: () => (armed ? action() : setArmed(true)) };
}
