# src/settings

The player's settings and the game's save. Settings are written only by the
menu and read only by the game.

## Main flows

**Changing a setting.**

1. A menu row calls `updateSettings` or `applyQualityPreset` (`settingsStore.ts`).
2. The store saves to `localStorage` and tells its listeners.
3. `SettingsBinder` pushes every value into the running game: camera, sound,
   render distance, resolution, shadows, clouds, ground detail, model detail.
   Model detail goes to everything in `models`: the barrels and the crops. A new model
   with detail levels is added to that list in `src/game/bindSettings.ts`.
4. Nothing in the game writes back.

**Presets.** Low, Medium and High each write a fixed set of graphics values
(`QUALITY_PRESETS` in `gameSettings.ts`). Changing one of those values by hand
makes the preset "custom".

**Volumes.** Every setting whose name ends in `Volume` is one (`VolumeKey`), 0 to 1:
`soundVolume` is the main one, and the other seven are a share of it, 1 by default.
`menuVolume` is read by the menu's click itself (`mountOverlay`), not pushed by
`SettingsBinder`.

**Loading.** A saved file is merged onto the defaults. A graphics value the
file does not have yet is taken from the file's preset, so a player on Low
never gets a new value at High.

**The saved game is not here.** It is a separate channel in `src/save/`, kept
in IndexedDB. The settings are how you like to play and belong to the browser;
a save is how far you have got and belongs to a slot.

## Who reaches what

Only the player, through the pause menu's sections. The game reads the store
but never changes it.

## Start reading

`gameSettings.ts` (what exists and the presets), then `settingsStore.ts`, then
`SettingsBinder.ts`.
