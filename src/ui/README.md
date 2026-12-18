# src/ui

The React overlay over the game: the pause menu, the stats panel, the bar and
bag, the world map, prompts and notices.

## Main flows

**The game and React meet in one place, `bridge.ts`.** The game publishes
stats; React sends commands. React state is never written at frame rate.

**The pause menu** is a drawer with two levels: the section names
(`menuSections.ts`), then one section's rows. A settings component renders
rows only. A save that cannot be kept is said under the title, like a refused
mouse (`saveRefused`).

**Saves** (`SavesSettings.tsx`): one card per slot (`SaveSlotCard.tsx`) with
the game's date, place, time played and when it was saved, and its buttons
(`SlotActions.tsx`): Play or New game, Export, Delete, Import file. Delete
asks twice (`useTwoClicks.ts`, which "Start over" uses too). The slot being
played offers no Play and no Import. Every button is a command; only the game
touches the saves.

**Graphics** (`GraphicsSettings.tsx`): Quality preset, render resolution, auto
resolution, sun effects, shadows, clouds, ground detail and model detail. Each row writes the
settings store; `SettingsBinder` carries it into the game.

**The fly camera's hint** (`FlyHint.tsx`): one line of its keys at the
bottom, while `C` has the camera out and the game is not paused.

**The controls list** (`controlsList.ts`) is written by hand and shown in the
menu. It names what each key does on land and in deep water. Add a key there
when you add one to the game.

## Who reaches what

The player, whenever the game is paused (the mouse is free). Commands such as
setting the time or the weather, or playing a save slot, go through the
bridge to the running game.

## Start reading

`mountOverlay.tsx`, `Overlay.tsx`, then `bridge.ts` and `bridgeMessages.ts`.
