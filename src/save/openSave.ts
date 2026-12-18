import { FORMAT_1_KEY } from "./fromFormat1";
import { readSaveFile } from "./readSaveFile";
import { SaveDatabase } from "./SaveDatabase";
import type { SaveFile } from "./saveFile";
import { RETIRED_SECTIONS, SAVE_SECTIONS } from "./saveSections";

/** A save that was read, checked and brought up to this build's shape. */
export type LoadedGame = {
  readonly file: SaveFile;
  readonly sections: ReadonlyMap<string, unknown>;
};

/** What the game starts from: the slot being played and what was in it. */
export type OpenedSave = {
  /** Null where the browser keeps nothing: the game runs, unsaved. */
  readonly database: SaveDatabase | null;
  readonly slot: number;
  /** The game to put back, or null for a new one. */
  readonly game: LoadedGame | null;
  /** Why the slot could not be read. Saving is then off, so nothing writes over it. */
  readonly refused: string | null;
};

/** The first slot, played when none has been chosen yet. */
const FIRST_SLOT = 1;

/**
 * Opens the saved games before the world is built, because the world is
 * built from the saved clock. Moves a format 1 save into the first slot the
 * first time this build runs.
 */
export async function openSave(): Promise<OpenedSave> {
  const database = await SaveDatabase.open();
  if (!database) return { database, slot: FIRST_SLOT, game: null, refused: null };
  let slot = FIRST_SLOT;
  try {
    await moveFormat1(database);
    slot = (await database.readActiveSlot()) ?? FIRST_SLOT;
    const raw = await database.read(slot);
    if (raw === undefined) return { database, slot, game: null, refused: null };
    const read = readSaveFile(raw, SAVE_SECTIONS, RETIRED_SECTIONS);
    return read.ok
      ? { database, slot, game: read, refused: null }
      : { database, slot, game: null, refused: read.reason };
  } catch {
    // The database opened but would not answer. Whatever is in the slot stays
    // there: saving is off rather than writing a new game over it.
    const refused = "This save cannot be loaded: the browser could not read it.";
    return { database, slot, game: null, refused };
  }
}

/**
 * Moves the save kept in the browser's simple storage into slot 1.
 *
 * Only into an empty database, and the old entry is removed only once the new
 * copy has been read back and accepted: a move that fails part way leaves the
 * old save where it was, to be tried again on the next start. An old save that
 * cannot be read is left alone too, never deleted.
 */
async function moveFormat1(database: SaveDatabase): Promise<void> {
  const text = readFormat1Text();
  if (text === null || (await database.readAll()).size > 0) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return;
  }
  const read = readSaveFile(parsed, SAVE_SECTIONS, RETIRED_SECTIONS);
  if (!read.ok) return;
  await database.write(FIRST_SLOT, read.file);
  const back = readSaveFile(await database.read(FIRST_SLOT), SAVE_SECTIONS, RETIRED_SECTIONS);
  if (!back.ok) return;
  await database.writeActiveSlot(FIRST_SLOT);
  try {
    localStorage.removeItem(FORMAT_1_KEY);
  } catch {
    // Storage switched off since: the copy in slot 1 is what counts now.
  }
}

function readFormat1Text(): string | null {
  try {
    return localStorage.getItem(FORMAT_1_KEY);
  } catch {
    return null;
  }
}
