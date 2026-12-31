# src/minimap

The map in the bottom-left corner. First person only. The menu (Performance, Mini-map)
chooses what it is:

- **3D**: a second camera that follows the player, its picture, and the compass over it;
- **2D**: a piece of the painted map that `M` opens, with an arrow for the player.

## Main flows

**Each simulation step** (`MiniMap.update`, from `stepWorld`).

1. The slide between the two poses moves on (`advanceBlend`): over the
   shoulder by default, straight overhead while `T` is held. Flying over 15 m it
   goes overhead by itself, and comes back under 10 m: over the shoulder it showed
   ground 370 m ahead, or only fog. Overhead it hangs over the ground, not over the
   flier, so a storm's mist does not hide the ground.
2. The camera is placed behind the player on their heading, pitched to look
   at them (`miniMapPoses.ts`). Its yaw is the player's yaw, so the map is
   always player-up.
3. The compass, sun and moon markers are worked out for the next picture.

**Each drawn frame** (`MiniMapPicture`).

1. Before the scene draws: if 50 ms have passed (125 with Slower mini-map), a new
   picture is ordered.
   `ViewBoxFilter` takes the camera's view box, and the compass canvas is
   repainted (`drawMiniMapDecor`).
2. The scene draws. The picture's render target draws only the meshes
   `ViewBoxFilter.meshesInView` returns.
3. After the scene draws: the last picture is laid into the corner in one
   draw.

**While the game loads**, every frame draws the whole world into the picture
(`drawEverything`). WebGPU builds each material's shaders again for this small target,
and a house or a tree new to the map used to stop the game for that.

**In 2D** (`FlatMap`, `drawMapPiece`). No second camera draws.

1. The piece of the big map round the player is copied into the compass canvas: 150 m to
   each side, three times that while `T` is held or high in the air.
2. Names of settlements, a red N and the arrow are drawn over it. North is always up, as
   on the big map, so the arrow turns and the map does not.
3. It is painted again only when the player has moved or turned.
4. Until the big map is painted there is nothing to show, so choosing 2D has it painted
   sooner (`Haste`, "soon", in `world/map/paintInSlices.ts`): about 7 s after loading.

The loading frames draw the 3D picture whatever is chosen. Without that, choosing 3D while
playing would build its shaders then, and stop the game.

**Window resized**: the target is remade at the corner's size in real pixels
(`miniMapCorner`).

**With a friend** (`src/online/friendPlace.ts`). The 3D map has a blue dart on a ring, pointing
the way to them. The 2D map has a blue arrow where they are, or on its rim when they are
further off, and is painted again when they move.

## Rules that fail silently

- **Hand the target its meshes through `getCustomRenderList`, never
  `renderListPredicate`.** The predicate empties and refills the target's
  watched `renderList`, and Babylon then marks every mesh in the scene
  light-dirty. Every material rebuilt its settings twenty times a second, and
  each of those frames took 24 ms instead of 11.
- **Give the target a list at all.** With none, it draws every enabled mesh
  on its camera's layers, however far outside its view.
- **The camera needs `updateUpVectorFromRotation = true`.** Straight down,
  without it, the map drifts and flips as the player turns.

## Who reaches what

- **The player** sees it in first person and holds `T` for the overhead
  pose. `C` (the fly camera) hides it: `CameraSwitcher` calls `setShown`.
- **React** owns only the compass canvas element (`ui/MiniMap.tsx`). It
  reaches the game through the bridge; the render loop paints it, never
  React state.

## Where to start reading

`MiniMap.ts` for the poses, the step and the choice of map, then `MiniMapPicture.ts` for
how the 3D picture is drawn and laid in, or `FlatMap.ts` for the 2D one.
