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

**How grass is drawn.** Two patches of thin-instanced blades follow the
player (`Meadow`, `GrassField`). The season colours the shared blade, and
`GrassTintPlugin` gives each blade its own shade from where it stands.

## Who reaches what

- **The player** sees and walks on all of it. Ground textures and grass
  shading need no input.
- **The Graphics menu** sets Ground detail (Off, Low, High), together with
  shadows, clouds and sun effects, through the settings store.

## Start reading

- Ground: `terrain/Terrain.ts`, then `terrain/groundDetail/GroundDetail.ts`.
- Grass: `Meadow.ts`, `GrassField.ts`, `GrassTintPlugin.ts`.
- Weather: `weather/Weather.ts`.

The root `README.md` explains each system in depth, with measured costs.
