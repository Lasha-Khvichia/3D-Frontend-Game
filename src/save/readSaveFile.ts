import { fromFormat1, isFormat1 } from "./fromFormat1";
import { SAVE_FORMAT, type SaveFile, type SavedSection } from "./saveFile";
import type { SaveSection } from "./saveSection";
import { isFiniteNumber, isPlainObject, isWholeNumber } from "./shapeChecks";

export type ReadSave =
  | {
      readonly ok: true;
      /** The file as stored: header and sections, each at the version it was written in. */
      readonly file: SaveFile;
      /** Every section's data, brought up to this build's version and checked. */
      readonly sections: ReadonlyMap<string, unknown>;
    }
  | { readonly ok: false; readonly reason: string };

/** The schema half of a section: all the reader needs. */
type SectionShape = Pick<SaveSection, "key" | "version" | "upgrades" | "fits">;

/**
 * Reads a saved game, of any format and any version, into this build's shape
 * — or refuses it, saying why. Never half: one bad section refuses the whole
 * file, because a game put back in part (the clock without the field, the
 * field without the bag) is worse than one not put back.
 */
export function readSaveFile(
  raw: unknown,
  known: readonly SectionShape[],
  retired: readonly string[],
): ReadSave {
  const file = isFormat1(raw) ? fromFormat1(raw) : raw;
  if (!isPlainObject(file) || !isFiniteNumber(file.format)) return refuse("it is not a saved game");
  if (file.format > SAVE_FORMAT) return refuse("it was saved by a newer version of the game");
  if (file.format !== SAVE_FORMAT) return refuse("its layout is not one this game knows");
  const { savedAt, playSeconds, totalHours, place, sections } = file;
  if (!isFiniteNumber(savedAt) || !isFiniteNumber(playSeconds) || !isFiniteNumber(totalHours)) {
    return refuse("its clock is damaged");
  }
  if (typeof place !== "string" || !isPlainObject(sections)) return refuse("it is damaged");

  const stored: Record<string, SavedSection> = {};
  const read = new Map<string, unknown>();
  for (const [key, entry] of Object.entries(sections)) {
    if (retired.includes(key)) continue;
    const shape = known.find((section) => section.key === key);
    if (!shape) return refuse(`it has a part this version does not know ("${key}")`);
    if (!isPlainObject(entry) || !isWholeNumber(entry.version) || entry.version < 1) {
      return refuse(`its "${key}" part is damaged`);
    }
    if (entry.version > shape.version) return refuse("it was saved by a newer version of the game");
    const data = upgrade(shape, entry.version, entry.data);
    if (data === REFUSED || !shape.fits(data)) return refuse(`its "${key}" part is damaged`);
    stored[key] = { version: entry.version, data: entry.data };
    read.set(key, data);
  }
  return {
    ok: true,
    file: { format: SAVE_FORMAT, savedAt, playSeconds, totalHours, place, sections: stored },
    sections: read,
  };
}

const REFUSED = Symbol("refused");

/** Runs a section's data through every upgrade from its version to this build's. */
function upgrade(shape: SectionShape, from: number, data: unknown): unknown {
  let current = data;
  for (let version = from; version < shape.version; version += 1) {
    const step = shape.upgrades[version];
    if (!step) return REFUSED;
    try {
      current = step(current);
    } catch {
      return REFUSED;
    }
  }
  return current;
}

function refuse(reason: string): ReadSave {
  return { ok: false, reason: `This save cannot be loaded: ${reason}.` };
}
