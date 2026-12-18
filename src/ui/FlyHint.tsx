import { useGameStats } from "./useGameStats";

/**
 * The fly camera's keys, on screen for as long as it is out (`C`).
 *
 * The interaction prompt shows in first person only, so the two never share
 * the line they both sit on.
 */
export function FlyHint() {
  const { paused, firstPerson } = useGameStats();
  if (paused || firstPerson) return null;

  return (
    <p className="overlay__prompt">
      W A S D fly · Space up · Shift down · Wheel: speed · C: back to your eyes
    </p>
  );
}
