import { readSaveFile } from "./readSaveFile";
import { RETIRED_SECTIONS, SAVE_SECTIONS } from "./saveSections";

/** One slot as the menu lists it. */
export type SlotSummary =
  | { readonly slot: number; readonly state: "empty" }
  | {
      readonly slot: number;
      readonly state: "saved";
      readonly savedAt: number;
      readonly playSeconds: number;
      readonly totalHours: number;
      readonly place: string;
    }
  | { readonly slot: number; readonly state: "unreadable"; readonly reason: string };

/** What the menu shows for one slot, read exactly as loading it would read it. */
export function summariseSlot(slot: number, raw: unknown): SlotSummary {
  if (raw === undefined) return { slot, state: "empty" };
  const read = readSaveFile(raw, SAVE_SECTIONS, RETIRED_SECTIONS);
  if (!read.ok) return { slot, state: "unreadable", reason: read.reason };
  const { savedAt, playSeconds, totalHours, place } = read.file;
  return { slot, state: "saved", savedAt, playSeconds, totalHours, place };
}
