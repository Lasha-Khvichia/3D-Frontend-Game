# src/world/forest

Every tree of both maps: the forests, light, medium and deep, with open grass
between them, and the 44 trees round the village. `src/world/trees/` beside it holds
what trees need from elsewhere: the wind, the kinds, and where the village's trees stand.

## What each file knows

| File                                  | What it does                                                               |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `woodShare.ts`                        | how closely trees stand at a place, 0 to 1: the one rule everybody asks    |
| `forestFloor.ts`                      | how dark the ground is there, for its colour, the grass and the flowers    |
| `forestCells.ts`                      | the net of squares a tree may stand in, and its dice                       |
| `roomForTree.ts`                      | what the water, slope, roads, stones, springs and fields say about a place |
| `plantPlot.ts`                        | every tree and bush on one plot of 64 m                                    |
| `ForestGround.ts`                     | the fine ground where it has grown, the coarse where it has not            |
| `ForestPlots.ts`                      | plants plots round the player and forgets them behind                      |
| `villageTrees.ts`                     | the village's trees as trees of the forest, their trunks and grass         |
| `forestShapes.ts`                     | the eight shapes: two oaks, two birches, two spruces, a willow, a hazel    |
| `forestModels.ts`                     | their meshes, from the file Blender wrote (`tools/blender/trees/`)         |
| `forestBarks.ts`                      | the barks: a photograph each, with relief for the trees close by           |
| `leafSheet.ts`, `leafSheetCode.ts`    | the picture on the leaf cards, and the shader that reads it                |
| `farPictureLayout.ts`, `pictureSpans` | how the far pictures lie in their sheet, and how wide each is              |
| `NearTrees.ts`, `treeTiers.ts`        | the trees near the eye, as meshes in two levels of detail                  |
| `FarTrees.ts`, `farTreeGlsl/Wgsl.ts`  | all the others, as pictures turned to the eye                              |
| `TreeShadows.ts`                      | what casts the shadows: coarse copies nobody sees                          |
| `TrunkBlocks.ts`                      | 32 invisible blocks that make the nearest trunks solid                     |
| `forestLeafMaterials.ts`              | the leaves' materials: cut by the sheet, with frost, snow and wind         |
| `Forest.ts`                           | all of it together, and what the rest of the game may ask                  |

## Main flows

**Where the forests are** (`woodShareAt`). Three layers of noise: where a forest is,
which kind it is, and the glades in it. Trees stand on 13% of the places in a light
forest, 40% in a medium one, and on every place in the heart of a deep one. Nothing
grows within 30 m of a settlement, and forests are whole again 95 m out. It is a
function of the place alone. The trees, the ground's colour, the grass, the flowers,
both maps and the picture from the air all ask it, so they agree.

**Planting** (`ForestPlots.update`, each step).

1. The plots of 64 m in sight are listed, the nearest first.
2. Plots are planted for at most 0.7 ms of a step.
3. In each square of 5.2 m a tree stands or does not, by dice hashed from the square.
   `RoomForTree` then refuses it on a road, by the water, on a steep slope, high up a
   mountain, on a stone, on a tilled field, or by a tree of the village. Those are
   planted first, and ask nobody for room.
4. The same plot always gets the same trees, so nothing is stored or saved.
5. On the Crescent a plot far off is planted from the coarse ground, and again from
   the fine ground once that has grown.

**Drawing** (`Forest.present`, each frame).

1. Within 24 m a tree is a mesh with all its leaf cards and rough bark. Within 60 m it is
   a simpler mesh with fewer, larger cards, and smooth bark. These are the distances on High;
   Medium is 0.8 of them and Low 0.6 (`treeReach`).
2. Further off it is one picture, 4 vertices. The picture comes in over the last few
   metres. Bushes end at 43 m and have none.
3. All trees of one shape and level are one draw call for the wood and one for the
   leaves: at most 32, and one more for every far tree together.

**The year** (`setSeason`). The leaves take the colours of `src/world/seasons`, and
broadleaves drop them in two ways (`leavesLeft`): some twigs are not drawn, and on the
others the leaves come down one by one until the bare twigs are left. A far picture holds the bare branches
as well, so one picture serves the whole year. Spruces stay green.

**What else knows the trees.** `forest.nearby` is a list of the trees within 68 m,
always the same list: falling leaves drop from them (`LeafFall`) and their rustle is
heard (`LeafRustle`). `trunkWithin` keeps the hoe 2.9 m from a trunk.
`keepOffTrunks` turns a boar round one.

## Rules that fail silently

- **Never ask the ground where a forest is.** Ask `woodShareAt`. A second rule for the
  same thing would put green on the map where there is no tree.
- **The far shader is written twice**, `farTreeGlsl` and `farTreeWgsl`, line for line alike.
- **So is the leaf shader**, `LEAF_SHEET_GLSL` and `LEAF_SHEET_WGSL`.
- **With the wind on, every instance must be a whole tree.** Its foot is the instance's own
  place. A mesh whose instances are pieces of a tree would tear.
- **The leaf sheet is numbers, not a colour.** Its material is `MATERIAL_OPAQUE` on purpose:
  the plugin cuts the leaves out. Let Babylon cut by the alpha and the bare twigs go too.
- **Help for thin things far away must shrink with the leaves** (`leafLook.y`), or far trees
  keep their leaves all winter.
- **Bare twigs far off are drawn by a grain** (`BARE_CUT`). Cut at one number, a bare crown
  is a black ball or only a stick.
- **The names, order and trunks in `FOREST_SHAPES`** are those of `tree_forms.py`.
- **If the models do not arrive, there are no trees**, and only a warning in the console.
- **A leaf mesh shares one material a kind for the season's colour.** Give it a copy of
  a colour, never the kind's own (`leafColours.ts`).
- **A batch that needs a bigger buffer takes it through `setInstances`**
  (`src/core/keptDrawing.ts`), or fast drawing plays the old one and WebGPU drops the frame.
- **A new mesh here goes through `drawForLoading`**, or its shader is built while playing.

## Who reaches what

Every player, on both maps. No key and no setting of its own: **Model detail** moves the
levels, **Shadows** how far trees cast, **Render distance** how far they
are seen. The mini-map leaves the trees out and shows the dark ground under them.

## What it costs

About 1 ms a frame in a deep forest and nothing that can be measured in the village street
(WebGPU, RTX 4050 laptop). The files are 6.4 MB: `trees.glb` 1.7, the leaves 1.1, the far
pictures 2.3, and the barks. The table is in the root `README.md`, "Forests".

## Start reading

`Forest.ts`, then `woodShare.ts`, `plantPlot.ts` and `NearTrees.ts`.
