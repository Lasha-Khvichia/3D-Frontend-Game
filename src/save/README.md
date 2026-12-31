# src/save

The saved game: what is written down, where, and how an old save is brought
up to date. Three slots in the browser's IndexedDB, written while you play,
plus export to a file and import from one.

## What a save holds

Only what the date cannot work out again. The weather, the snow, the wet
ground, the sky and the seasons are functions of the clock, so the clock
brings them back. Two things about the snow are the player's doing: which
hours the menu held a weather for (the snow is replayed from them), and what
was dug, ploughed or heaped. Plain footprints are not kept,
nor is snow lying on a floor indoors.

**A crop is saved as what the player did to it**: its square, its kind, the hour
it was sown and the hours it was watered. How far it has grown is not in the
save. It is replayed from the weather on loading (`src/world/farm/README.md`).

`snow` is at version 2: a stored level is half a millimetre, not an eighth, so that a
heap or a trench can be 32 m deep (`quarterLevels.ts`). `farm` and `carrying` are at version 2. Their upgrades from version 1 add no
crops and nothing given, so an older save is handed the new things in the kit.

A save file (`saveFile.ts`) is a **header** and **sections**:

- the header: the layout number (`format`), when it was written, seconds
  played, the clock, and the place in words;
- one section per system, each with its own `version` and its own data.

The clock is in the header, not a section: the world is built from it, so it
must be known before there is anything to restore into.

**A section may be restored before all its things exist.** On the Crescent the
dens past today's island arrive a few seconds after loading, once the coarse
ground has grown. `boars` restores through `Boars.restoreDeaths`, which lays
down the boars that are there and keeps the rest of the deaths until their
dens arrive; `Boars.deaths` writes those kept deaths back too, so a save made
in the first seconds loses none.

| Section    | File                          | Data                                   |
| ---------- | ----------------------------- | -------------------------------------- |
| `player`   | `sections/playerSection.ts`   | where the player stands and faces      |
| `farm`     | `sections/farmSection.ts`     | broken squares; what was sown, watered |
| `carrying` | `sections/carryingSection.ts` | slots, the one in hand, the kit given  |
| `boars`    | `sections/boarSection.ts`     | boars dead, by id, with the hour       |
| `weather`  | `sections/weatherSection.ts`  | every weather the menu held, and when  |
| `snow`     | `sections/snowSection.ts`     | snow dug, ploughed or heaped, by block |
| `fires`    | `sections/fireSection.ts`     | houses whose fire was put out, by name |
| `warmth`   | `sections/warmthSection.ts`   | how warm the player is, and how wet    |

## Adding something new to the save

1. Write `sections/<thing>Section.ts` with `defineSection`: a `key`,
   `version: 1`, `upgrades: {}`, a `fits` test, `collect` and `restore`.
2. Add one line to `SAVE_SECTIONS` in `saveSections.ts`.

That is all. An older save has no such section, so the system keeps what a new
game gives it.

## Changing what a section holds

1. Raise its `version` by one.
2. Add `upgrades[old version]`: a function from the old data to the new.
3. Put a real save from the build before the change in `examples/` and list
   it in `checkSaveExamples.ts`.

Never edit an upgrade, `fromFormat1` or an example once shipped: some save
somewhere was written by that build. A section that is taken out goes into
`RETIRED_SECTIONS`, and its key is never used again.

## Main flows

**Starting** (`openSave`, called by `main.ts` while the engine starts).

1. Open the database. Without one (a private window, storage off) the game
   runs and says it will not be kept.
2. The first time, move the format 1 save — the single browser-storage entry
   before slots — into slot 1. The old entry is removed only after the copy
   is read back and accepted.
3. Read the slot being played through `readSaveFile`, which upgrades every
   section and checks it. One bad section refuses the whole file.
4. `buildWorld` is built at the saved hour, then `attachSave` restores the
   sections in list order before the first frame.

**Writing** (`GameSave`). Every 20 real seconds, and when the tab is hidden or
closed. One record, one transaction, committed at once. Writing is off when
the slot's save was refused, so a new game never writes over it.

**Slots** (`SaveSlots`, from the Saves section of the pause menu).

- Play another slot: this one is written, writing stops, the page reloads into
  the other slot. An empty slot starts a new game.
- Delete: two clicks. Deleting the slot being played is starting over.
- Export: the slot as it is stored, as a JSON file, even one this build cannot
  read.
- Import: a file into an empty slot that is not being played, only if it
  reads. Never over a game.

## Who reaches what

The player, through the pause menu's Saves section and "Start over". The menu
sends commands over the bridge; only `SaveSlots` and `GameSave` touch the
database.

## Checks

`npm run check:saves` (run by `npm run build`) loads every example in
`examples/` and refuses a set of damaged and newer files. It also fails when a
section's version has no upgrade from any earlier version.

## Start reading

`saveFile.ts`, `saveSection.ts`, `saveSections.ts`, then `readSaveFile.ts`,
`openSave.ts` and `GameSave.ts`.
