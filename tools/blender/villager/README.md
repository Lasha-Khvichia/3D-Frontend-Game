# tools/blender/villager

Builds the woodcutter, the first villager, from nothing: his body, face, beard
and every garment, down to the one file the game reads. About 14 minutes, all
on the processor.

```
python tools/blender/villager/build_woodcutter.py people.local/work
```

This is plain Python; it starts Blender itself, once for each step. Add
`--blender <path>` if Blender is not at `D:/Blender/blender.exe`. Add
`--from <step>` to go on from a step, for example `--from make_low`: every step
leaves its result in the work folder.

**For a trial** set `VILLAGER_OUT` to an empty folder. The finished files go
there and the game's own are left alone.

## What the work folder must hold

| Folder          | What                                                                       |
| --------------- | -------------------------------------------------------------------------- |
| `assets/`       | MakeHuman's system assets, unpacked (CC0)                                  |
| `blender-home/` | Blender's own settings folder, with the add-on MPFB 2.0.18 installed in it |

Both are too big for git. Any folder whose name ends in `.local` is ignored,
which is why the work folder lives in `people.local/`.

## What each step does, in order

| Step             | What it makes                                                               |
| ---------------- | --------------------------------------------------------------------------- |
| `make_body`      | the man himself: age, build and face, from MakeHuman's shapes               |
| `measure_body`   | his body in the game's directions, and how far every point is from his skin |
| `add_face`       | eyes, brows, lashes, hair and shoes                                         |
| `groom_beard`    | weathered skin; brows and beard as strips of painted strands                |
| `sew_clothes`    | one garment a run: cut from the distance to his skin, then hung as cloth    |
| `trim_jerkin`    | belt, purse, knife, buttons, garters and hat, cut to the jerkin as it hangs |
| `dress_body`     | everything he wears, each layer in its own cloth or leather                 |
| `make_low`       | the game's simple meshes, laid out on one picture                           |
| `bake_sheet`     | colour, corner shade and relief of the fine man onto the simple one         |
| `write_pictures` | `woodcutter-colour.webp` and `woodcutter-relief.webp`                       |
| `pack_villager`  | `woodcutter.glb`, `woodcutter-hair.webp` and `joints.json`                  |

The other files are used by these: `cut_solids` (shapes made of distances to
his skin), `cloth_looks` (cloth that shows its seams), `clear_eyes`, and
`places` (where the finished files go). `show_packed` and `photograph` draw
pictures of him, to look at before he goes into the game.

## Rules that fail silently

- **The model and `joints.json` belong together.** An old one beside a new one
  tears him apart in the game.
- **Run Prettier on `src/world/people/body/joints.json` after a build**, or
  `npm run format:check` fails.
- **Run the steps one after another.** Three bakes at once used up the memory.
- **The names of the layers** (`near-jerkin`, `mid-linen` and so on) must match
  `src/world/people/body/`.
- Linen shirt and drawers are never taken off, so nothing under them is made.

## Who reaches what

Developers only. A player downloads the four finished files, 2.1 MB.
