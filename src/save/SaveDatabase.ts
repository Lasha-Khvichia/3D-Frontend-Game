import type { SaveFile } from "./saveFile";

const NAME = "game";
/** The database's own layout. Raised only if its stores change, never for a save's shape. */
const LAYOUT = 1;
const SLOTS = "slots";
const META = "meta";
const ACTIVE_SLOT = "activeSlot";

/**
 * The saved games, kept in the browser's IndexedDB: one record per slot, and
 * which slot is being played.
 *
 * A whole save is one record written in one transaction, so a slot is never
 * half old and half new. IndexedDB keeps far more than the browser's simple
 * storage, and copies a value without turning it into text first.
 *
 * Every write starts its transaction at once, with nothing awaited first:
 * the save made as the tab closes has only the moment it is called in.
 */
export class SaveDatabase {
  private constructor(private readonly database: IDBDatabase) {}

  /** Null where the browser will not keep anything: the game runs, unsaved. */
  static async open(): Promise<SaveDatabase | null> {
    try {
      const opening = indexedDB.open(NAME, LAYOUT);
      opening.onupgradeneeded = () => {
        opening.result.createObjectStore(SLOTS);
        opening.result.createObjectStore(META);
      };
      return new SaveDatabase(await settled(opening));
    } catch {
      return null;
    }
  }

  /** The stored file, unchecked, or undefined for an empty slot. */
  read(slot: number): Promise<unknown> {
    return settled(this.store(SLOTS, "readonly").get(slot));
  }

  /** Every slot that holds anything, by number, unchecked. */
  async readAll(): Promise<ReadonlyMap<number, unknown>> {
    const store = this.store(SLOTS, "readonly");
    const [keys, values] = await Promise.all([
      settled(store.getAllKeys()),
      settled(store.getAll()),
    ]);
    const all = new Map<number, unknown>();
    keys.forEach((key, index) => {
      if (typeof key === "number") all.set(key, values[index]);
    });
    return all;
  }

  write(slot: number, file: SaveFile): Promise<void> {
    return this.change(SLOTS, (store) => store.put(file, slot));
  }

  remove(slot: number): Promise<void> {
    return this.change(SLOTS, (store) => store.delete(slot));
  }

  async readActiveSlot(): Promise<number | null> {
    const slot = await settled(this.store(META, "readonly").get(ACTIVE_SLOT));
    return typeof slot === "number" ? slot : null;
  }

  writeActiveSlot(slot: number): Promise<void> {
    return this.change(META, (store) => store.put(slot, ACTIVE_SLOT));
  }

  private store(name: string, mode: IDBTransactionMode): IDBObjectStore {
    return this.database.transaction(name, mode).objectStore(name);
  }

  /** Runs one change and resolves once it is committed, not merely queued. */
  private change(name: string, apply: (store: IDBObjectStore) => IDBRequest): Promise<void> {
    const transaction = this.database.transaction(name, "readwrite");
    apply(transaction.objectStore(name));
    // Asks the browser to write now rather than when the task ends: as the
    // tab closes, there may be no later.
    transaction.commit();
    return new Promise((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }
}

/** A request's result, once it has one. */
function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
