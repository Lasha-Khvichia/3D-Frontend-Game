import type { SlotSummary } from "../save/slotSummary";
import { formatGameMoment, formatPlayTime, formatSavedAt } from "./formatSave";
import { SlotActions } from "./SlotActions";

/** One save slot: what is in it, and what can be done with it. */
export function SaveSlotCard({ summary, active }: { summary: SlotSummary; active: boolean }) {
  return (
    <div className="save-slot" data-active={active}>
      <p className="save-slot__name">
        Slot {summary.slot}
        {active ? " · playing now" : ""}
      </p>
      <SlotDetails summary={summary} active={active} />
      <SlotActions summary={summary} active={active} />
    </div>
  );
}

function SlotDetails({ summary, active }: { summary: SlotSummary; active: boolean }) {
  if (summary.state === "empty") {
    return <p className="save-slot__detail">{active ? "New game, not saved yet" : "Empty"}</p>;
  }
  if (summary.state === "unreadable") {
    return <p className="save-slot__detail is-unreadable">{summary.reason}</p>;
  }
  return (
    <>
      <p className="save-slot__detail">
        {formatGameMoment(summary.totalHours)}
        {summary.place ? ` · ${summary.place}` : ""}
      </p>
      <p className="save-slot__detail">
        Played {formatPlayTime(summary.playSeconds)} · saved {formatSavedAt(summary.savedAt)}
      </p>
    </>
  );
}
