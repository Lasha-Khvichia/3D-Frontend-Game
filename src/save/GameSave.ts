import type { World } from "../game/buildWorld";
import type { OpenedSave } from "./openSave";
import { placeName } from "./placeName";
import { SAVE_FORMAT, type SaveFile, type SavedSection } from "./saveFile";
import { SAVE_SECTIONS } from "./saveSections";

/** Real seconds between saves. A game day is twenty minutes, so this is about a game minute. */
const EVERY = 20;

/**
 * Keeps the slot being played up to date: every twenty seconds, and again
 * when the tab is hidden or closed, which is the last moment a browser allows.
 *
 * Only what the date cannot rebuild is written — each section says what that
 * is for its system. The weather, the snow, the wet ground and the sky come
 * back by themselves from the clock.
 *
 * Writing is off for good once `stop` is called, and from the start when the
 * slot's save could not be read: a new game must never write over it.
 */
export class GameSave {
  private since = 0;
  private played: number;
  private writing: boolean;
  private written: () => void = () => {};

  constructor(
    private readonly world: World,
    private readonly opened: OpenedSave,
  ) {
    this.played = opened.game?.file.playSeconds ?? 0;
    this.writing = opened.database !== null && opened.refused === null;
    const keep = (): void => void this.keep();
    window.addEventListener("pagehide", keep);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") keep();
    });
  }

  /** Called after every write that reached the database. */
  whenWritten(listener: () => void): void {
    this.written = listener;
  }

  /** Every step, so paused time is not counted as played. */
  update(seconds: number): void {
    this.played += seconds;
    this.since += seconds;
    if (this.since < EVERY) return;
    this.since = 0;
    void this.keep();
  }

  /** Writes the game into its slot now, and resolves once it is committed. */
  async keep(): Promise<void> {
    const { database, slot } = this.opened;
    if (!this.writing || !database) return;
    try {
      await database.write(slot, this.snapshot());
      this.written();
    } catch (error) {
      console.warn("The game could not be saved.", error);
    }
  }

  /** Stops every later write: the page is about to load another game. */
  stop(): void {
    this.writing = false;
  }

  private snapshot(): SaveFile {
    const sections: Record<string, SavedSection> = {};
    for (const section of SAVE_SECTIONS) {
      sections[section.key] = { version: section.version, data: section.collect(this.world) };
    }
    const { x, z } = this.world.player.controller.bean.position;
    return {
      format: SAVE_FORMAT,
      savedAt: Date.now(),
      playSeconds: Math.round(this.played),
      totalHours: this.world.dayNight.totalHours,
      place: placeName(x, z),
      sections,
    };
  }
}
