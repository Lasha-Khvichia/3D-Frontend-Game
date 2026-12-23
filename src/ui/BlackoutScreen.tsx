import { useGameStats } from "./useGameStats";

/**
 * The screen going black, and coming back the next morning: when a boar puts
 * you down, and when you go to bed.
 *
 * Always mounted, so the fade can run both ways: the game only says when it
 * starts and when you wake, and the stylesheet does the rest.
 */
export function BlackoutScreen() {
  const { dark, words } = useGameStats().blackout;
  return (
    <div className="blackout" data-dark={dark} aria-hidden={!dark}>
      <p className="blackout__words">{words}</p>
    </div>
  );
}
