import type { SlotSummary } from "../save/slotSummary";
import { sendCommand } from "./bridge";
import { ImportSaveButton } from "./ImportSaveButton";
import { useTwoClicks } from "./useTwoClicks";

/**
 * What can be done with one slot. The slot being played is never loaded into
 * or played again from here: it is the game on screen, and it saves itself.
 */
export function SlotActions({ summary, active }: { summary: SlotSummary; active: boolean }) {
  const { slot } = summary;
  const remove = useTwoClicks(() => sendCommand({ type: "delete-save", slot }));
  const empty = summary.state === "empty";
  if (active && empty) return null;

  return (
    <div className="save-slot__actions">
      {active ? null : (
        <button
          type="button"
          className="menu__button is-primary"
          onClick={() => sendCommand({ type: "play-save", slot })}
        >
          {empty ? "New game" : "Play"}
        </button>
      )}
      {empty ? (
        <ImportSaveButton slot={slot} />
      ) : (
        <>
          <button
            type="button"
            className="menu__button"
            onClick={() => sendCommand({ type: "export-save", slot })}
          >
            Export
          </button>
          <button
            type="button"
            className="menu__button"
            data-armed={remove.armed}
            onClick={remove.click}
          >
            {remove.armed ? "Click again" : "Delete"}
          </button>
        </>
      )}
    </div>
  );
}
