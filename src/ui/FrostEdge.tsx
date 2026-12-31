import { useGameStats } from "./useGameStats";

/** Warmth, in the hundred, at which frost begins to creep in, and at which it is as thick as it gets. */
const BEGINS = 36;
const THICKEST = 6;

/**
 * Frost creeping in from the edges of the screen as the player freezes. Kept
 * mounted and only faded, so nothing is built as it first appears.
 */
export function FrostEdge() {
  const { bodyWarmth, paused, firstPerson } = useGameStats();
  const cold = Math.min(1, Math.max(0, (BEGINS - bodyWarmth) / (BEGINS - THICKEST)));
  const shown = firstPerson && !paused ? cold : 0;
  return <div className="frost" style={{ opacity: shown }} />;
}
