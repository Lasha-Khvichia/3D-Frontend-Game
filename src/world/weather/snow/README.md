# src/world/weather/snow

Snow that lies: how deep it is, what it looks like up close, and what the
player does to it. Falling snow is in `../precipitation/`.

## What is worked out, and what is kept

- **How deep the snow lies** is replayed from the weather, an hour at a time
  since 1 September (`SnowTrail`, `passHour`). It is never stored. The same date
  always has the same snow.
- **What was done to it** is kept (`deep/PressedSnow`): boot prints, trenches,
  what a shovel took, and what was heaped. No date can work that out.
- **What was brought indoors** (`indoors/`) lasts until it melts, and is never
  saved.

## Main flows

**Depth.** `Weather` says what falls each hour, or what the menu held in that
hour (`HeldWeather`). Fresh snow is loose and deep; it settles over days into a
seventh of its depth. `SnowGround.update` puts sixteen depths, one per 20 m of
height, into `snowField` for the shaders.

**A step.**

1. `StrideTracker` says a foot came down. The sound asks what the ground is.
2. `SnowGround.stride` hands it to `deep/SnowTread`, which presses a boot print
   over a fifth of a second (`deep/bootPrint`) and kicks up crumbs.
3. Where the snow stands over 40 cm above the feet, the body ploughs a trench
   instead, every step (`plough`), with the boot prints in its floor.
4. `SnowGround.paceAt` slows the player by the loose snow in front of them
   (`deep/snowPace`). In their own trench nothing is loose, so it is quick.

**A shovelful** (`src/game/shovelSnow.ts`).

1. A click starts the dig (`ShovelWork`). At the bite, `SnowGround.dig` takes up
   to 40 litres from the square aimed at (`deep/ShovelledSnow.take`).
2. The snow stays on the blade, and slows the player, until the next click.
3. That click throws it (`deep/ThrownSnow`). It flies, hits the snow or a wall,
   and is laid down as a heap no steeper than loose snow stands (`heap`).
4. Putting the shovel away with snow on it drops the snow at the feet.

**Drawing.** Within 25 m the snow is its own sheet of ground, five rings of
corners, 2.5 cm apart near the eye (`deep/StandingSnow`, `createSnowRings`). It
is lifted in the vertex shader by the depth, less what is gone, plus what is
piled. Further off, the terrain itself is raised (`snowGroundGlsl`, `Wgsl`).

**Fading.** Wind and new snow fill a print, and a heap settles. Both are clocks
that every stored level is counted from, so nothing is redrawn as it fades.

**Snow in the houses** (`indoors/`, wired by `src/game/buildIndoorSnow.ts`).

1. `SnowTread` tells `IndoorSnow` of every boot that comes down (`onBoot`), and how
   deep the snow stands there. In snow the boot loads up. On a bare floor each step
   leaves a print (`offTheSole`) and 14% less on the boot: about 15 prints.
2. `DoorDraught` blows snow in at a door: a gust of 1.1 s as it opens, or as the
   player comes in through an open one, if snow lies outside. While snow falls and
   the door stands open, a little more drifts in, most with the wind behind it.
3. `FloorSnow` holds every piece, in one mesh and one draw call, at most 1,600.
   Beside a burning fire a piece lasts 15 s, and 2.2 s more for each metre away. It
   shrinks only in the second half of that. With the fire out it lasts 20 times as
   long in a frost, 4 times in a thaw.
4. The mesh is drawn from the first frame, empty: switched on at the door, its
   shaders would be built there and freeze the game.

**Saving.** `src/save/sections/snowSection.ts` keeps the blocks that were dug,
ploughed or heaped: at most 300, 5 KB each. Plain prints are not kept.

## Who reaches what

The player, by walking, by opening doors, and with the shovel. Boars only read the depth
(`Boars.useSnow`): they sink 32 cm at most, and are slowed. The menu reaches it
through the clock and the held weather. Moving the clock back clears every print.

## Start reading

`SnowGround.ts`, then `deep/PressedSnow.ts`, `deep/SnowTread.ts`,
`deep/ShovelledSnow.ts`, and `deep/standingSnowGlsl.ts`. For the houses,
`indoors/IndoorSnow.ts`.
