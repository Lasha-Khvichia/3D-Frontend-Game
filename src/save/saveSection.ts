import type { World } from "../game/buildWorld";

/** Turns a section's data from one version into the next. */
export type SectionUpgrade = (old: unknown) => unknown;

/**
 * What a section's data is, apart from the running game: its name in the file,
 * its version, the steps that bring older versions up to date, and the test
 * that says whether data read back really has its shape.
 */
export type SectionSchema<Data> = {
  /** Its name in the file. Never changed once a save has used it. */
  readonly key: string;
  /** Raised by one each time the data changes shape, with an upgrade from the one before. */
  readonly version: number;
  /**
   * `upgrades[n]` turns version n's data into version n + 1's. Never edited
   * once a build with it has shipped: some save somewhere was written by it.
   */
  readonly upgrades: Readonly<Record<number, SectionUpgrade>>;
  readonly fits: (data: unknown) => data is Data;
};

/** One section, as the save reads and writes it: whatever its data is. */
export type SaveSection = {
  readonly key: string;
  readonly version: number;
  readonly upgrades: Readonly<Record<number, SectionUpgrade>>;
  readonly fits: (data: unknown) => boolean;
  /** What to write down, read from the running game. */
  readonly collect: (world: World) => unknown;
  /** Puts data that `fits` back into the running game. */
  readonly restore: (world: World, data: unknown) => void;
};

/**
 * One system's part of the saved game.
 *
 * Whatever the section holds, `collect`, `restore` and `fits` are checked
 * against each other here, by type. A section missing from an older file is
 * simply not restored: the system keeps the state a new game gives it.
 */
export function defineSection<Data>(
  section: SectionSchema<Data> & {
    readonly collect: (world: World) => Data;
    readonly restore: (world: World, data: Data) => void;
  },
): SaveSection {
  return {
    key: section.key,
    version: section.version,
    upgrades: section.upgrades,
    fits: section.fits,
    collect: section.collect,
    restore: (world, data) => {
      if (!section.fits(data)) throw new Error(`The saved "${section.key}" does not fit.`);
      section.restore(world, data);
    },
  };
}
