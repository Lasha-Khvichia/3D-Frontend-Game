import { useGameStats } from "./useGameStats";

/** What a villager is saying to the player: their name, and the words, low on the screen. */
export function Speech() {
  const { speech, paused, firstPerson } = useGameStats();
  if (!speech || paused || !firstPerson) return null;

  return (
    <p className="overlay__speech">
      <span className="overlay__speaker">{speech.who}</span>
      {speech.words}
    </p>
  );
}
