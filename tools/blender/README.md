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

## build_barrel.py

Makes the oak barrel: `public/models/barrel.glb` and its two textures.

```
D:/Blender/blender.exe --background --factory-startup \
    --python tools/blender/build_barrel.py -- <scan cache folder>
```

It runs in about 15 seconds, on the CPU.

**What it does, step by step.**

1. Downloads one scan, Poly Haven's `oak_veneer_01`, into the cache.
2. Builds the barrel in code: 16 staves, four iron hoops, a rim and a sunken
   head. Staves and heads get different oak, so the grain runs the right way.
3. Builds three detail levels to keep: `near` (28 sides, real hoops),
   `mid` (14 sides) and `far` (8 sides, flat top).
4. Bakes the detailed barrel onto them: colour, then the normal (the relief),
   then ambient occlusion, which darkens the colour in the grooves.
5. Writes `barrel-colour.webp` and `barrel-relief.webp`, reads them back and
   stops if they differ from what was baked.
6. Exports the three levels as one GLB, meshopt-compressed, and prints each
   level's triangles.

The level names must match `BARREL_LEVELS` in
`src/world/barrels/barrelShape.ts`.

## build_crops.py

Makes the crops: `public/models/crops.glb` and `crops-colour.webp`. It needs no
download.

```
D:/Blender/blender.exe --background --factory-startup \
    --python tools/blender/build_crops.py
```

**What it does, step by step.**

1. Paints one 256 px picture with a strip for each part: blade, stem, ear, awn,
   row, leaf, root, seed. Grain is painted without its colour; the game
   multiplies the green or the gold in.
2. Builds one square metre of each crop at each stage, from ribbons. Nothing is
   see-through, so a field needs no sorting.
3. Exports every stage and detail level as one GLB. A mesh is called
   `<model>-<level>`, such as `barley-ripe-mid`.

The names must match `CROP_MODELS` in `src/world/farm/crops/cropModels.ts`, and the rows
must stand in the four furrows of `createSoilTile.ts`.

## build_bed.py

Makes the player's bed: `public/models/bed.glb` and `bed-colour.webp`. It needs no
download, and takes about 20 seconds.

```
D:/Blender/blender.exe --background --factory-startup \
    --python tools/blender/build_bed.py
```

It builds an oak frame, a mattress, a pillow and a blanket twice: fine for the
bake, and simple for the game. It bakes colour and corner shade onto the simple
one. There is one detail level, called `near`. Its outside size must match
`src/world/bed/bedPlace.ts`.

## build_floor_texture.py

Paints the floorboards of the houses: `public/models/floor-colour.webp`, 20 KB. It needs
no download, and takes about 2 seconds.

```
D:/Blender/blender.exe --background --factory-startup \
    --python tools/blender/build_floor_texture.py
```

Seven oak boards one above the other, 2.56 m long and 19 cm wide, each going round along
its length, and an eighth strip as dark as a gap. `src/world/houses/layFloorBoards.ts`
cuts the planks out of these strips: the numbers in both must match.

## build_woodyard.py

Makes the things in the woodcutter's yard: `public/models/woodyard.glb` and its two
pictures. It needs no download.

```
D:/Blender/blender.exe --background --factory-startup \
    --python tools/blender/build_woodyard.py
```

One mesh each: `block`, `axe`, `log`, `half`, `pile` and `bench`. The names and sizes must
match `src/world/people/yard/`. The axe stands on the butt of its handle, its edge
towards the game's +z, because his hands are put on it by those numbers.

## villager/

Builds the woodcutter himself, in many steps. It has its own guide:
[villager/README.md](villager/README.md). Two files here are used by it:

- `sculpt_fields.py`: shapes made of distances. A shape says how far a point is
  from its surface; shapes are melted together, cut, and turned into a mesh.
- `villager_looks.py`: linen, wool, leather, felt and iron, painted in code.

## bake_model.py

What every model script shares: a clean scene, a mesh builder (`Builder`), material
tools, the bake, the WebP writer with its check, and the GLB export with meshopt
and no materials. A new model is a
new `build_<thing>.py` that imports it.

## Who reaches what

Developers only. Players download what the scripts wrote, never the scans or
the scripts.

## Licences

Every scan is CC0: free to change and redistribute, with no attribution
required. Keep it that way. A source that forbids redistributing its raw files
cannot be used in a web game, because the browser downloads them.
