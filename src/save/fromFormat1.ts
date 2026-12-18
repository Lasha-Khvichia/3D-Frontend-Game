import { placeName } from "./placeName";
import { SAVE_FORMAT, type SavedSection } from "./saveFile";
import { isFiniteNumber, isPlainObject, type PlainObject } from "./shapeChecks";

/** Where format 1 lived: one entry in the browser's storage. */
export const FORMAT_1_KEY = "game.save.v1";

/**
 * Whether a parsed value is a format 1 save: the single entry kept in the
 * browser's storage before there were slots. It has no format number.
 */
export function isFormat1(raw: unknown): raw is PlainObject {
  return isPlainObject(raw) && !("format" in raw) && "totalHours" in raw;
}

/**
 * A format 1 save, laid out as format 2. Every section it had becomes that
 * section's version 1, which is what its data was; later versions are reached
 * by each section's own upgrades. Nothing here is checked: the reader checks
 * the result exactly as it checks any file.
 *
 * Never edit this to match a newer section: it describes the old file as it
 * was written, and those files do not change.
 */
export function fromFormat1(old: PlainObject): unknown {
  const sections: Record<string, SavedSection> = {
    player: { version: 1, data: old.player },
    weather: { version: 1, data: { held: old.held } },
  };
  if (old.tilled !== undefined) sections.farm = { version: 1, data: { tilled: old.tilled } };
  if (old.boarDeaths !== undefined)
    sections.boars = { version: 1, data: { deaths: old.boarDeaths } };
  if (old.carrying !== undefined) sections.carrying = { version: 1, data: old.carrying };
  const player = isPlainObject(old.player) ? old.player : {};
  const place =
    isFiniteNumber(player.x) && isFiniteNumber(player.z) ? placeName(player.x, player.z) : "";
  return {
    format: SAVE_FORMAT,
    savedAt: Date.now(),
    playSeconds: 0,
    totalHours: old.totalHours,
    place,
    sections,
  };
}
