# src/settings

The player's settings: what they are, where they are kept, and how they reach
the running game. Only the menu writes them, and the game only reads them.

## Main flows

**Changing a setting.**

1. A menu row calls `updateSettings` or `applyQualityPreset` (`settingsStore.ts`).
2. The store saves to `localStorage` and tells its listeners.
3. `SettingsBinder` pushes every value into the running game: camera, sound,
   render distance, resolution, shadows, clouds, ground detail, model detail.
4. Nothing in the game writes back.

**Two settings go to a list, not to one system.** Both lists are in
`src/game/bindSettings.ts`. Something new that is missing from its list ignores the
setting, with no error.

- **Model detail** goes to `models`: the barrels, the crops, the villagers and the
  forests. Each has a `setQuality`. In the forests it decides how far off a tree is
  still a mesh and not a picture.
- **Shadows** go to `trees`: the forests, which draw every tree. They have a
  `setShadowRange`, the distance within which trees cast a shadow. On Far it is
  longer.

**The Performance switches** (`FpsSaver` in `gameSettings.ts`, `applyFpsSavers` in
`SettingsBinder.ts`). Each turns one saving on or off, at once, with no reload. They are
not graphics settings: no preset changes them, and changing one does not make the preset
"custom".

| Setting             | From the start | Reaches                                      |
| ------------------- | -------------- | -------------------------------------------- |
| `fastDrawing`       | on             | the engine (`setFastDrawing`)                |
| `skipUnseenShadows` | on             | the sky's shadow map (`ShadowCasterFilter`)  |
| `steadyPace`        | off            | `FramePacer`                                 |
| `simplerHouses`     | off            | the houses' trim distance (`WorldStreaming`) |
| `thinnerGrass`      | off            | the blades each patch draws (`Meadow`)       |
| `slowerMiniMap`     | off            | how often the 3D mini-map is drawn           |
| `miniMapStyle`      | 3D             | `MiniMap.setFlat`                            |

The two that are on change no pixel. **A new switch must not change a material's shader
settings while playing**, or it freezes the game like the doors once did.

**What the player's settings do on the broom.** The binder gives them all to
`PlayerController`, which also flies.

- **Field of view** goes through `setFieldOfView`, never to the camera itself:
  speed widens the view, and the controller has to know what to come back to.
- **Travel speed** multiplies the flight too, but never past 40 m/s.
- **Head bob** also scales how much the view leans into a turn and widens. At 0
  the view stays level and does not widen.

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

**In a friend's world** the binder drops the menu's date, time and weather commands
(`DayNightCycle.isLed`): the clock and the sky are the friend's. `playerName` is the name they
see over your head.

## Who reaches what

Only the player, through the pause menu's sections. The game reads the store
but never changes it.

## Start reading

`gameSettings.ts` (what exists and the presets), then `settingsStore.ts`, then
`SettingsBinder.ts`.
