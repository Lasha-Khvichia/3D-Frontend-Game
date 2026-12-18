# src/scenes

The scene the game runs in, before anything is put in it.

## Main flows

**Making the scene** (`createMainScene.ts`, called once by `main.ts` through
`GameRuntime.loadScene`).

1. `createEmptyScene` makes a Babylon scene with collisions on, the distance
   fog, the ambient fill light and one camera, `fly-camera`. Babylon cannot
   draw a scene with no camera.
2. `createMainScene` returns it as it is. It is kept apart so the empty base
   can serve menus and loading screens too.
3. `buildWorld` (`src/game/`) then fills it. `attachPlayer` finds the camera by
   `FLY_CAMERA_NAME` and hands it to `FlyCamera`, which moves it when `C` is
   pressed. The player's eyes are a second camera, made by `PlayerController`.

The camera has no controls of its own. It used to be an orbit camera that
circled the village centre with the mouse; `C` now flies it instead.

## Who reaches what

Nothing here is reached by the player directly. `SceneLighting` finds the
ambient light by `AMBIENT_LIGHT_NAME`, and `attachPlayer` finds the camera.

## Start reading

`createEmptyScene.ts`, then `createMainScene.ts`.
