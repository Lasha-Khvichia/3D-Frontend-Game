/**
 * The saved game as it is written down: a header, then one section per system.
 *
 * The header is what the slot list shows, plus the clock. The clock is not a
 * section because it is not put back like one: the world is built from it
 * (`DayNightCycle` replays the wet and snow trails up to that hour as it is
 * made), so it must be known before anything exists to restore into.
 *
 * Every value is plain data — numbers, strings, lists and objects — because
 * the same file goes into IndexedDB and out as JSON when it is exported.
 */

/**
 * The layout of the file itself, not of any section. Raised only if the
 * header changes; sections have versions of their own. Format 1 was the
 * single browser-storage entry before slots, and has no number in it.
 */
export const SAVE_FORMAT = 2;

/** One system's part of the file, with the version its data was written in. */
export type SavedSection = { readonly version: number; readonly data: unknown };

export type SaveFile = {
  readonly format: number;
  /** Real time it was written, in milliseconds since 1970. */
  readonly savedAt: number;
  /** Seconds actually played: paused time is left out. */
  readonly playSeconds: number;
  /** The game's clock: hours since midnight on 1 January, Year 1. */
  readonly totalHours: number;
  /** Where the player stood, in words, for the slot list. */
  readonly place: string;
  readonly sections: Readonly<Record<string, SavedSection>>;
};

/** The number of save slots. */
export const SLOT_COUNT = 3;
