# src/world

Everything in the world: the island's ground, grass, trees, stones, rivers,
roads, houses, sky, weather, seasons and light. Each system is built in
`src/game/` and stepped from `stepWorld`; nothing here creates the engine or
the loop.

## Main flows

**A system's life.** `src/game/buildWorld.ts` builds it and hands it what it
needs. `stepWorld` advances it 60 times a second. What it shows is drawn by
Babylon every frame. Settings reach it only through `SettingsBinder`.

**How the ground is drawn** (`terrain/`).

1. The island's height function is sampled once into a grid (`HeightGrid`).
2. Rivers are cut in, roads are found, and both are painted into it.
3. Patches of ground are built around the player, finer near them
   (`terrain/patches/`). Each vertex gets a colour (`terrainColour`) and four
   texture shares: meadow, road, sand, rock (`terrain/groundDetail/terrainSurface`).
4. Within 150 m, `GroundDetailPlugin` lays photographed textures over that
   colour. On High their bumps tilt the light too. Rain, frost and snow are
   drawn over them.

**How a model made in Blender gets into the world** (`models/`, `barrels/`).

1. A script in `tools/blender/` wrote one GLB with every detail level, and its
   textures, into `public/models/`.
2. The system that uses it (`Barrels`) builds its colliders and grass blockers
   at once, then asks `loadModel` for the GLB. The game does not wait.
3. `loadModel` reads and decompresses the GLB, and turns it to the game's
   axes. `ModelInstances` makes one thin-instance mesh per level.
4. Every step, each copy gets the level its distance needs. The Model detail
   setting moves those distances nearer.

**How grass is drawn.** Two patches of thin-instanced blades follow the
player (`Meadow`, `GrassField`). The season colours the shared blade, and
`GrassTintPlugin` gives each blade its own shade from where it stands.

## Who reaches what

- **The player** sees and walks on all of it. Ground textures and grass
  shading need no input.
- **The Graphics menu** sets Ground detail (Off, Low, High) and Model detail
  (Low, Medium, High), together with shadows, clouds and sun effects, through
  the settings store.
- **The player bumps into barrels** and can stand on them; nothing else
  changes them.

## Start reading

- Ground: `terrain/Terrain.ts`, then `terrain/groundDetail/GroundDetail.ts`.
- Grass: `Meadow.ts`, `GrassField.ts`, `GrassTintPlugin.ts`.
- Weather: `weather/Weather.ts`.
- Models: `barrels/Barrels.ts`, then `models/loadModel.ts` and
  `models/ModelInstances.ts`.

The root `README.md` explains each system in depth, with measured costs.
