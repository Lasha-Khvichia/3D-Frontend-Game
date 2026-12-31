# src

The game's source: a Babylon.js world with a React menu over it.

## How the game starts

0. The loading screen is plain HTML in `index.html`, styled by
   `ui/loading.css`, so it is on screen at the first paint, before any script
   has loaded. Each step below names itself on it (`game/loadingStages.ts`).
1. `main.ts` mounts the React overlay, starts opening the saved game
   (`save/openSave.ts`), then asks for a graphics engine (WebGPU, else
   WebGL2). If none can be made, the overlay says why.
2. It registers the material plugins every standard material gets: cloud
   shadows, mountain shade, lamp light, ground mist. This must happen before
   any material exists.
3. `game/buildWorld.ts` builds every system and wires them together, at the
   saved game's hour.
4. `settings/SettingsBinder.ts` pushes the saved settings into the world
   (`game/bindSettings.ts`). That is also what fetches the ground textures,
   for the chosen quality. It is given the whole `GameRuntime`, because some
   settings belong to the engine and not to the world: the resolution, fast
   drawing and the pace of the frames.
5. The save's sections are put back (`save/attachSave.ts`). Then the
   workers grow the ground's tiles round the place the player stands
   (`WorldStreaming.growAround`), and the opening world is built there
   (`showOpeningWorld`). On today's island every tile is already grown.
6. `game/openWhenReady.ts` waits for what arrives later (the ground's
   textures, the barrels from Blender, the clouds, the sea bed's depths), then
   starts the fixed 60-step loop, draws the view every way play can first draw
   it, and waits for the graphics card to finish building its shaders. Then the
   loading screen fades and the pause menu is there.

## While the game runs

`main.ts` hands the loop two functions. Sound, falling rain and a few effects
also follow the drawn frame by themselves, on real time.

1. **Every step, 60 times a second:** `game/stepWorld.ts` moves every system
   on, in a fixed order, and the save writes when it is due. Everything the
   game decides happens here. No step runs while the game is paused.
2. **Every drawn frame, after the steps:** `game/presentWorld.ts` places what
   the player watches move: the camera, the things in hand, the sea's waves
   and the rings in the water. It is for the picture only.

## Who reaches what

The player reaches everything through the keyboard, the mouse and the menu.
The menu talks to the game only through `ui/bridge.ts` and the settings store.

## Folders

| Folder      | What it holds                                         |
| ----------- | ----------------------------------------------------- |
| `core/`     | engine, fixed-step loop, frame pace, fast drawing     |
| `game/`     | the world built, wired and stepped                    |
| `save/`     | the saved game: slots, sections, upgrades, export     |
| `world/`    | everything in the world: ground, sky, weather, houses |
| `player/`   | the player, camera, controls, collisions              |
| `items/`    | what the player carries                               |
| `audio/`    | every sound: a recording, or made in code             |
| `minimap/`  | the corner map, in 3D or 2D                           |
| `ui/`       | the React overlay and the bridge                      |
| `settings/` | the settings store and its binder                     |
| `scenes/`   | the scene factory                                     |
| `styles/`   | the page's base stylesheet                            |

## Start reading

`main.ts`, then `game/buildWorld.ts`, `game/stepWorld.ts` and
`game/presentWorld.ts`. The deep notes
are in the root `README.md`; the rules for code changes are in `CLAUDE.md`.
