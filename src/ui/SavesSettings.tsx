import { SaveSlotCard } from "./SaveSlotCard";
import { useGameStats } from "./useGameStats";

/**
 * The Saves section: every slot, the one being played marked. The game is
 * written into its slot by itself; this is where another is chosen, and where
 * a game goes out to a file and comes back from one.
 */
export function SavesSettings() {
  const { saves, activeSave, saveMessage } = useGameStats();
  return (
    <>
      {saves.map((summary) => (
        <SaveSlotCard key={summary.slot} summary={summary} active={summary.slot === activeSave} />
      ))}
      {saveMessage ? <p className="save-slot__message">{saveMessage}</p> : null}
      <p className="menu__hint">Playing another slot reloads the game. This one is saved first.</p>
    </>
  );
}
