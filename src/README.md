# src

The game's source: a Babylon.js world with a React menu over it.

## How the game starts

1. `main.ts` mounts the React overlay, starts opening the saved game
   (`save/openSave.ts`), then asks for a graphics engine (WebGPU, else
   WebGL2). If none can be made, the overlay says why.
2. It registers the material plugins every standard material gets: cloud
   shadows, mountain shade, lamp light, ground mist. This must happen before
   any material exists.
3. `game/buildWorld.ts` builds every system and wires them together, at the
   saved game's hour.
4. `settings/SettingsBinder.ts` pushes the saved settings into the world.
   That is also what fetches the ground textures, for the chosen quality.
5. The save's sections are put back (`save/attachSave.ts`), and the fixed
   60-step loop starts.
6. Models made in Blender (`world/models/`) arrive a moment later, and are
   drawn as soon as they do. Whatever stops the player or keeps the grass off
   was built in step 3, so nothing waits for them.

## Who reaches what

The player reaches everything through the keyboard, the mouse and the menu.
The menu talks to the game only through `ui/bridge.ts` and the settings store.

## Folders

| Folder      | What it holds                                         |
| ----------- | ----------------------------------------------------- |
| `core/`     | engine, fixed-step loop, frame stats                  |
| `game/`     | the world built, wired and stepped                    |
| `save/`     | the saved game: slots, sections, upgrades, export     |
| `world/`    | everything in the world: ground, sky, weather, houses |
| `player/`   | the player, camera, controls, collisions              |
| `items/`    | what the player carries                               |
| `audio/`    | every sound, made in code                             |
| `minimap/`  | the corner map                                        |
| `ui/`       | the React overlay and the bridge                      |
| `settings/` | the settings store and its binder                     |
| `scenes/`   | the scene factory                                     |
| `styles/`   | the page's base stylesheet                            |

## Start reading

`main.ts`, then `game/buildWorld.ts` and `game/stepWorld.ts`. The deep notes
are in the root `README.md`; the rules for code changes are in `CLAUDE.md`.
