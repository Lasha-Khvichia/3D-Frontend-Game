# The trees, built in Blender

These scripts build the files for the new trees: four barks, a sheet of leaf
twigs, eight tree shapes, and pictures of every tree for the distance. Nobody
runs them while playing. A developer runs them by hand, and the game only gets
the files they write.

Everything is built, and the game reads all of it (`src/world/forest/`).

## Run it

```
blender --background --factory-startup --python tools/blender/trees/build_trees.py -- <scans> <game folder>
```

- `<scans>` is the folder with the photographs listed below.
- `<game folder>` is this repository.
- Add `barks`, `leaves` or `trees` to build only that part. `trees` needs the
  leaf sheet to be there already.

It uses the graphics card when there is one. Check first that no other Blender
render is running on the machine.

## The photographs

They come from Poly Haven (CC0) and are not in git. They lie in
`trees.local/scans/`.

| Used for      | Files                                      |
| ------------- | ------------------------------------------ |
| Oak bark      | `jolcham_oak_bark_01_{diff,nor_gl}_2k.jpg` |
| Willow bark   | `bark_willow_{diff,nor_gl}_2k.jpg`         |
| Spruce bark   | `fir_tree_01_bark_{diff,nor_gl}_2k.png`    |
| Spruce sprays | `fir_tree_01_twig_{diff,alpha}_2k.png`     |

The birch bark and the leaves of oak, birch, willow and hazel are made here, not
photographed.

## What happens, step by step

1. **Barks** (`bark_pictures.py`). Evens out each photograph so that its repeat
   does not show, and paints the birch. Writes `tree-bark-<kind>.webp` and
   `tree-bark-<kind>-relief.webp`.
2. **Leaves** (`leaf_pictures.py`). Models each leaf, hangs the leaves on a twig,
   and photographs the twig from above. Writes `tree-leaves.webp`: eight tiles of
   512 pixels, four across and two down.
3. **Wood** (`skeletons.py`). Grows the lines of each tree. Broad-leaved trees
   reach for spots of light inside the shape of their crown. A spruce is a mast
   with rings of boughs.
4. **Meshes** (`tree_meshes.py`). Lays bark round the lines, spreads the roots,
   and hangs the leaf cards. Each tree has two levels, `close` and `mid`, and
   each level has `wood` and `leaves`.
5. **Far pictures** (`far_pictures.py`). Photographs every tree from eight sides
   at three heights, into one sheet of 4096 by 1536.
6. **Files** (`build_trees.py`). Writes `trees.glb`, `tree-pictures.webp` and the
   width of each picture in metres (`src/world/forest/pictureSpans.json`).

Everything goes to `public/models/` except the last file.

## Rules to keep

- **The leaf sheet has no colour of its own.** Each point is half of how much
  lighter or darker it is than the leaf's colour. The game gives the colour by
  kind and by season.
- **The sheet's alpha is the order of falling.** Each leaf has a number from 0.52
  to 0.94. Raising the cut-off takes the leaves off one by one. Spruce is always
  1, because it keeps its needles.
- **Blue is the bare twigs**, also behind the leaves. They stay when the leaves are
  gone. The sheet must stay lossless: elsewhere the alpha is 0, and a lossy file
  throws the colour there away.
- **`SOLID_UV` in `leafSheet.ts` is a point of the oak tile's stalk.** After a new
  leaf sheet, check that it is still solid, or trunks cast no shadow.
- **Leaf cards are in random order**, so the first part of them is spread over
  the whole crown.
- **The far pictures are shares, not colours**: red is leaf, green is light, blue
  is bare wood. They must stay lossless (quality 100), or the three mix.
- **`trunk_radius` in `tree_forms.py`** must be the same as in
  `src/world/forest/forestShapes.ts`. The game's solid block is made from it.
- The names and the order in `FORMS` are the names and the order of
  `FOREST_SHAPES`.

## Where to start reading

`tree_forms.py` has every number of every tree. `build_trees.py` shows the order
of the work. `scene_tools.py` holds the small tools that all of them share.
