# src/world/weather/snow

Snow that lies: how deep it is, what it looks like up close, how it carries whoever
walks on it, and what the player does to it. The ice on the rivers and the sea is here
too (`ice/`). Falling snow is in `../precipitation/`.

## What is worked out, and what is kept

- **How deep the snow lies, how cold it is, and how thick the ice is** are replayed
  from the weather, an hour at a time since 1 September (`SnowTrail`, `passHour` in
  `snowAndIceHour.ts`). They are never stored. The same date always has the same
  winter.
- **What was done to it** is kept (`deep/PressedSnow`): boot prints, trenches,
  what a shovel took, and what was heaped. No date can work that out.
- **What was brought indoors** (`indoors/`) lasts until it melts, and is never
  saved.

## Main flows

**Depth.** `Weather` says what falls each hour, or what the menu held in that
hour (`HeldWeather`). Each hour of `passHour` does four things, at sixteen heights,
one per 20 m:

1. Snow falls loose, up to 2.6 cm an hour. **There is no most**: it grows for as long
   as it snows. Settling never takes more than half of what falls in that hour.
2. Loose snow settles into a seventh of its depth over days: slower in a hard frost,
   sooner in wet snow, and never more than 2 cm an hour.
3. Warm air and rain melt it, the loose snow first.
4. The pack takes the air's temperature in some five hours (`chill`). That decides
   whether a crust carries.

`SnowGround.update` puts the sixteen depths into `snowField` for the shaders. Snow is
lifted in shaders, which Babylon cannot see, so `snowRoom` leaves room for it over
every mesh it stands on, or a patch just under the view would vanish with its snow.

**On the roofs** (`roofs/`). The same depth as on the ground beside them. `RoofSnow` is
one mesh a settlement, lying flat on the roofs; its shader lifts it, with a rounded lip
along each edge. While no snow lies it draws one triangle and is never switched off, so
the first snowfall builds no shader. That count changes through `setDrawnCorners`
(`src/core/keptDrawing.ts`), here and on the standing sheet, or fast drawing goes on
drawing the old one.

**How the snow carries the player** (`deep/SnowFooting`, `deep/snowBearing`).

1. `weighDown` (`src/game/`) says before each step what the player weighs with all they
   carry, and what strength is left to them.
2. `sinksInto` says how deep that weight goes. Loose snow is pressed until it is dense
   enough. Firm snow is a crust: frozen it carries, thawing it breaks. Nobody sinks
   further than to the knees, or to the thighs under a load: 36 cm at 75 kg, 39 cm at
   95 kg, 49 cm at 148 kg. From there down the snow itself carries.
3. So the player **walks on top of deep snow**, however deep it is. The feet sink in
   and tread up at 1.2 m a second. Snow trodden once is not sunk into again.
4. `paceAt` slows them by the snow their legs go through (`snowPace`), divided by
   their strength. `jumpAt` shortens a jump by the same snow.
5. A wall of snow over 90 cm higher than the feet can be trodden up only slowly, and
   a much higher one not at all: `stoppedBy` is `"wall"`. With a heavy load and a
   freezing body the legs give up in knee-deep snow: `"weak"`. `weighDown` says why.
6. A fall is braked by the snow it goes through (`slowFall`).

`WinterGround` puts this and the ice into the questions the player asks of the ground.

**A step.**

1. `StrideTracker` says a foot came down. The sound asks what the ground is.
2. `SnowGround.stride` hands it to `deep/SnowTread`, which presses a boot print
   over a fifth of a second (`deep/bootPrint`), as deep as the foot rests, and kicks up
   crumbs.
3. Where the snow stands over 40 cm above the feet, the body ploughs a trench
   instead, every step (`plough`), with the boot prints in its floor. The floor of the
   trench is where the snow carries, not the ground.

**Ice** (`ice/`, replayed in the same `passHour`).

1. Ice grows with the square root of the frost it has had, and a degree over freezing
   takes 6 mm a day away (`iceAfterHour`). So it goes slowly in spring, over weeks.
2. A river is worked out by its height. The sea is worked out at four depths
   (`chillSea`): its water first has to cool to −1.5 °C, the deeper the slower. So the
   beach freezes first, and the deep sea weeks later.
3. From 10 cm it carries a person: `WinterGround` answers with its surface.
   `src/game/tellWinter.ts` warns on thin ice, and says when it gave way.
4. `IcePlugin` draws it on the rivers' and the sea's water, from the same numbers. Thin
   ice is a skin, then plates, then a closed sheet that takes snow. It goes the same way
   back. The waves die under it (`openShare`).
5. Ice with no snow on it is drawn by `ice/bareIceShaders.ts`: dark and clear, milky where
   air froze into it, thin white cracks that go down into the ice, bubbles, and the sky
   mirrored at a low angle. Cracks and bubbles close by are drawn, further off they are
   not. It is only the look: how thick the ice is and where it holds stay in `iceHour.ts`.

**A shovelful** (`src/game/shovelSnow.ts`).

1. A click starts the dig (`ShovelWork`), indoors as well. At the bite, `SnowGround.dig` takes up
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
   On a warm floor a piece lasts 15 s beside the fire, and 2.2 s more for each metre
   away. It shrinks only in the second half of that. The air on the floor decides how
   fast (`RoomAir.at(0)`): in full from 11 °C, and 20 times slower in a frost. So by a
   door left open in winter it stays, though the fire burns. Within 2.2 m of a burning
   fire its shine melts the snow however cold the floor is.
4. The mesh is drawn from the first frame, empty: switched on at the door, its
   shaders would be built there and freeze the game.
5. **A shovelful thrown on a floor** is a heap in `PressedSnow`, like one outside.
   `HeapMelt` melts it by the air on the floor and the fire's shine, one block a step,
   by the hours since that block's last turn. So a night slept melts a night's worth.

**Saving.** `src/save/sections/snowSection.ts` keeps the blocks that were dug,
ploughed or heaped: at most 300, 5 KB each. Plain prints are not kept. A stored level
is half a millimetre, so 16 bits reach 32 m; version 1 kept an eighth (`quarterLevels`).

## Who reaches what

The player, by walking, by opening doors, and with the shovel. Boars only read the depth
(`Boars.settleIn`): they sink 32 cm at most, and are slowed. The steps' sound asks it too
(`GroundSurfaces`): on a roof, a stone or a bridge under snow a step sounds like snow. The menu reaches it
through the clock and the held weather. Moving the clock back clears every print.

## Start reading

`SnowGround.ts`, then `deep/PressedSnow.ts`, `deep/SnowTread.ts`,
`deep/ShovelledSnow.ts`, and `deep/standingSnowGlsl.ts`. For walking on it,
`deep/snowBearing.ts` and `deep/SnowFooting.ts`. For ice, `ice/iceHour.ts`. For the
houses, `indoors/IndoorSnow.ts`.
