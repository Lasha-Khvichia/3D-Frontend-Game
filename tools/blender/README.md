# tools/blender

Scripts that make the game's art files in Blender. They run headless, with no
window, and write into `public/`. The game never runs them; a person runs
them when the art changes, and commits what they write.

## build_ground_textures.py

Makes the ground's two texture strips from four CC0 scans from Poly Haven:
short grass on soil, a stony dirt track, sand, and a rock face.

```
D:/Blender/blender.exe --background --factory-startup \
    --python tools/blender/build_ground_textures.py -- <scan cache folder>
```

Run it from the repository root. The cache folder should be outside the
repository: the scans are downloaded there once, about 50 MB.

**What it does, step by step.**

1. Downloads each scan's colour, normal and height maps (2048 px).
2. Halves them to 1024 px.
3. Colour: divides each texel by its surroundings, so only light and dark
   are left, and rescales each layer to average exactly 1. Stored halved.
4. Relief: the normal's two sideways parts, and the height stretched to 0–1.
5. Stacks the four layers top to bottom and writes two WebP strips into
   `public/textures/ground/`, then reads them back and prints each layer's
   average as a check.

The layer order (meadow, road, sand, rock) must match `GROUND_LAYERS` in
`src/world/terrain/groundDetail/groundLayers.ts`.

## Who reaches what

Developers only. Players download the strips the script wrote, never the
scans or the script.

## Licences

Every scan is CC0: free to change and redistribute, with no attribution
required. Keep it that way. A source that forbids redistributing its raw files
cannot be used in a web game, because the browser downloads them.
