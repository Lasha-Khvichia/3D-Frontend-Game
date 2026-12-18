import { publishStats, subscribeToCommands } from "../ui/bridge";
import { downloadSave } from "./downloadSave";
import type { GameSave } from "./GameSave";
import type { OpenedSave } from "./openSave";
import { readSaveFile } from "./readSaveFile";
import { SLOT_COUNT } from "./saveFile";
import { RETIRED_SECTIONS, SAVE_SECTIONS } from "./saveSections";
import { summariseSlot } from "./slotSummary";

/**
 * The menu's save slots: lists them, and plays, deletes, exports and imports.
 *
 * Changing which game is played reloads the page, after the current game is
 * written and writing is stopped, so every system is built fresh from the
 * other slot's clock. Nothing is ever written over a slot that holds a game:
 * an import goes only into an empty one, and deleting asks twice in the menu.
 */
export class SaveSlots {
  constructor(
    private readonly opened: OpenedSave,
    private readonly save: GameSave,
  ) {
    publishStats({ activeSave: opened.slot, saveRefused: refusedText(opened) });
    save.whenWritten(() => void this.publish());
    void this.publish();
    subscribeToCommands((command) => {
      if (command.type === "reset-game") void this.startOver();
      if (command.type === "play-save") void this.play(command.slot);
      if (command.type === "delete-save") void this.remove(command.slot);
      if (command.type === "export-save") void this.export(command.slot);
      if (command.type === "import-save") void this.import(command.slot, command.text);
    });
  }

  private async publish(): Promise<void> {
    const stored = (await this.opened.database?.readAll()) ?? new Map<number, unknown>();
    const saves = Array.from({ length: SLOT_COUNT }, (_, index) =>
      summariseSlot(index + 1, stored.get(index + 1)),
    );
    publishStats({ saves });
  }

  /** Wipes the slot being played and starts it again from the first day. */
  private async startOver(): Promise<void> {
    this.save.stop();
    await this.opened.database?.remove(this.opened.slot);
    window.location.reload();
  }

  /** Plays another slot: continues its game, or starts a new one in it. */
  private async play(slot: number): Promise<void> {
    const { database } = this.opened;
    if (!database || slot === this.opened.slot) return;
    await this.save.keep();
    this.save.stop();
    await database.writeActiveSlot(slot);
    window.location.reload();
  }

  private async remove(slot: number): Promise<void> {
    if (slot === this.opened.slot) return this.startOver();
    await this.opened.database?.remove(slot);
    await this.publish();
  }

  private async export(slot: number): Promise<void> {
    if (slot === this.opened.slot) await this.save.keep();
    const stored = await this.opened.database?.read(slot);
    if (stored !== undefined) downloadSave(stored, slot);
  }

  /**
   * Reads a save file the player picked into an empty slot, if it can be read.
   * Never into the slot being played, even empty: the running game would
   * write itself over the import at its next save.
   */
  private async import(slot: number, text: string): Promise<void> {
    const { database } = this.opened;
    if (!database || slot === this.opened.slot || (await database.read(slot)) !== undefined) {
      return publishStats({ saveMessage: `Slot ${slot} is not free to load a file into.` });
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const read = readSaveFile(parsed, SAVE_SECTIONS, RETIRED_SECTIONS);
    if (!read.ok) return publishStats({ saveMessage: read.reason });
    await database.write(slot, read.file);
    await this.publish();
    publishStats({ saveMessage: `Loaded into slot ${slot}. Choose Play there to continue it.` });
  }
}

/** What the pause menu says when this game will not be kept. */
function refusedText(opened: OpenedSave): string {
  if (!opened.database) return "This browser is not keeping saves, so this game will not be kept.";
  if (!opened.refused) return "";
  return `${opened.refused} Saving is off, so nothing writes over it. Export it from Saves to keep it, or start over.`;
}
