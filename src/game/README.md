# src/game

Where the world is built and wired together, and the order it steps in. No
other folder connects one system to another.

## Main flows

**Building the world** (`buildWorld.ts`, called once from `main.ts`).

1. `chosenWorld` reads the address: today's island, or the Crescent with
   `?world=crescent`. `buildHeightGrid` fetches the Crescent's painted map if
   asked, plans the springs and rivers and grows the ground in workers,
   while the loading screen keeps moving. Then
   `buildLand` makes the island, the player, the sky and the light. The saved
   clock is restored here, before anything reads the date. The underwater
   view is hooked to the view's draw here too; it needs no step. It is given
   the terrain as well as the ground walked on, for the sea floor's material.
   `buildWater` then adds the sea's waves and the water the player stirs, and
   gives the waves to the ground the player walks on.
2. `buildVillage` makes every house, with its doors, shutters, fire and
   chimney, the lanterns, the barrels, and the player's bed.
3. The stones, forests, streaming by distance and the world's edge are made.
   The forests come after the stones, because no tree stands in one.
   The edge is given the grid's extent: it turns a swimmer back 100 m before
   the ground ends, never at a distance from the coast. A flier meets a wind
   there that blows them back in.
   `blockGrass` gathers everything the grass must keep out of, in one go;
   `boulders.keepGrassOff` hands that grid to the stones, so stones a
   bigger world's tiles give later join it one by one. Then what the player
   carries, the boars, and the seasons. On a bigger world the
   boars of the dens past today's island are added once its coarse ground
   has grown (`buildCreatures`, `wildDens`); nothing waits for them.
4. `buildWeather` makes the weather and hands its state to every system that
   follows it.
   Its snow is handed to the boars, who stand on it, and to the player's ground.
   The boars get the forests' trunks too, to go round them (`Boars.settleIn`).
   `buildFarm` comes after it, because crops grow by the weather: the soil,
   the crops in it, and the plants that are drawn.
   `buildIndoorSnow` then joins it to the houses: boots bring it in, and it
   blows in at an open door.
   `buildWarmth` makes the air round the player and what is seen of it.
5. `buildSound` wires every sound to what it hears, splashes and the sea included
   (`hearDeeds` adds doors, fires, boars, an axe, broken ground and thrown snow), and tells
   the sound when the camera is under water.
6. All of it comes back as one flat `World`.

**One step** (`stepWorld.ts`, 60 times a second, never while paused). Every
system is called in a fixed order:

1. The clock, then everything that is a function of it: the weather, the
   forecast, wet ground, snow, the crops, the seasons, lightning.
2. What the player does: the items in hand, the broom (`rideBroom`), working the
   ground (`workTheGround`,
   and `shovelSnow` for the snow on it), fights, then
   the sea's waves, the player's own movement, what it does to the water, and
   the world's edge. The waves come before the player, who floats on them.
3. What follows the player: streaming by distance, the sky, the mini-map, the
   god rays, fires, the air and the player's warmth (`feelTheAir`), the snow on the
   floors, lamps, wind, trees, barrels, the fields, and last the grass.

**The `E` key** (`workTheGround`) asks one thing after another, and the first
that can use it takes it:

1. the villager the player is looking at (`talkToVillager`);
2. the fire they are looking at (`tendFire`);
3. the bed they are looking at (`goToBed`);
4. a window's shutters;
5. a river or a barrel, with a bucket in hand (`fillBucket`);
6. the square of field they are aiming at (`workTheField`).

**One press does one thing.** Each of the first five answers its line on the press
too, not an empty string: that is how the next one knows the press is taken. When
the bucket answered nothing, one press filled it at a barrel and then watered the
crop beside the barrel.

`E` does nothing while the screen is dark (`Blackout`): asleep, or knocked out. The
left click is for the hands: the sword, the shovel (`shovelSnow`), and eating
what is held (`eatHeld`).

**The broom** (`rideBroom.ts`). `B` or a click takes off and gets off. It runs before
the player's own step, which flies it, and gives the flight its wind and the warm air
that lifts it. `broomWords`
are the lines on the screen: the keys on the first flight, and warnings for
lightning, for a wind stronger than the broom, and for the edge of the world.
`aimShadows` keeps the sky light's shadows on the ground below a flier. How the
broom moves is in `src/player/flight/README.md`.

**Warm and cold** (`feelTheAir.ts`), each step, after the fires.

1. Every house's air is moved on to the clock (`HouseAir`), then the air where the player
   is (`AirHere`).
2. `warmTheBody` gathers what warms and cools them: wind, their own speed, sun, fire,
   rain, water, and how hard they run.
3. `sufferCold.ts` does what being cold does, and tells the overlay.
4. The dust, the mist and the breath are told where to be.

`showOpeningWorld` and the menu's clock call it with 0 seconds: everything is brought up
to the hour, and nobody gets colder.

**The villagers** (`buildPeople.ts`, `liveTheirDay.ts`, `talkToVillager.ts`). `buildPeople`
gathers what they walk among: walls, hearths, beds, barrels, posts, trunks and the woodyard.
`liveTheirDay` runs after the fires, which know the house the player is in, and `presentWorld`
draws them between steps. The guide is in `src/world/people/README.md`.

**Going to bed** (`goToBed.ts`).

1. The line shows when the player looks at the bed from at most 2.4 m.
2. `E` darkens the screen, at any hour of the day.
3. In the dark the clock moves on to the next 07:00. The player is healed, warm and dry, and
   stands beside the bed.
4. Nothing else is told. The weather, the snow and the crops are worked out
   from the clock, so they follow it.

The clock moves while the screen is black, 0.8 s before the light comes back
(`Blackout`). The one long frame it costs, 130 ms, is over by then.

**Filling the bucket** (`fillBucket.ts`). At a river, or at any barrel by a
house, because the nearest river is 500 m from the village. The sea, frozen or
open, and a frozen river are refused, and the line says why.

**What the player weighs** (`weighDown.ts`), at the start of each step, before they move.

1. 75 kg of body, every item's `kilos` (`src/items/itemKinds.ts`), and the snow on the
   shovel. The first kit makes 95 kg.
2. `SnowFooting.bear` gets the weight, and the strength left: the root of 75 over the
   weight, times what the cold leaves (`vigourLeft`).
3. Pushing for 0.6 s at snow that does not give shows a message with the reason.

**What the winter tells** (`tellWinter.ts`), after the player has moved: the snow's depth
and growth, and the ice, for the stats panel. It warns on thin ice.

A new system is a line in its builder and a line here.

**One drawn frame** (`presentWorld.ts`, after the steps). The camera, the
things in hand, thrown snow and the sea are placed between the last two steps, at the same
moment. It is for the picture only: nothing the game decides belongs there.

**With a friend** (`src/online/`). `main.ts` steps `OnlinePlay` after the save and presents it
after the world. It is not part of `World`: it reads the world, and the world does not know it.

**The first step is taken behind the loading screen** (`openWhenReady`), once everything has been
drawn. Until a step has run, every tool lies at the eye and no snow stands on the ground, and the
menu of a new game showed both. The tools must not be hidden before that: drawing them builds
their shaders.

**The opening frame** (`showOpeningWorld`). The game opens paused, so no step
has run. This brings everything up to the opening moment, then draws it:
anything the first step would change on screen (the mini-map's place, the
hoe's aiming mark, feet and eyes put on top of deep snow, which hearths burn, which trees cast shadows) is done
here, or the menu shows it wrong and Resume builds its shaders all at once.
On a bigger world `main.ts` first has the workers grow the tiles round the
player (`WorldStreaming.growAround`), so the opening's ground is not grown on
the page.

**Loading** (`loadingStages.ts`, `openWhenReady.ts`). `buildWorld` is async:
between its parts it names the stage on the loading screen and lets the page
paint (`enterStage`). After the world is built, `openWhenReady`:

1. waits for the ground's textures, the models (barrels, bed, crops), the clouds and the sea bed
   (at most 20 s; whatever has not come is named in the console);
2. starts the loop, so the first frame is drawn with all of them in it and
   no shader is built twice;
3. waits for every material to compile, then draws the view four ways round
   with the sun's shafts on and off, one frame each. The bed is drawn too, though it
   stands behind walls, or the first look at it would stutter. The mini-map draws the
   whole world in these frames, the sky's shadow map draws every caster
   (`drawEveryShadow`), and the fire's shadow map draws a house;
4. waits for the graphics card to finish (one pixel read back), then fades
   the screen.

On WebGPU a material needs a pipeline for each target it is drawn into, and
a drawn frame does not wait for it. Without step 3 the first Resume built 13
at once; now it builds one.

`bindSettings.ts` hands the settings binder every system the menu reaches;
it is here because `main.ts` passed 100 lines.

**Saving** lives in `src/save/`. `buildWorld` takes the saved clock
(`savedHours`, or null for a new game), because the world is built at that
hour; everything else in the save is put back afterwards by `attachSave`.

**Fights** (`fight.ts`): a boar's charge takes health and throws the player
through `knockBack`; at no health the player is carried home. Falls, crashes and
lightning are taken off the health in the same place (`takeKnocks`, `knockHarm`), all
through `hurtPlayer.ts`, which also ends a flight.

## Who reaches what

Nothing here is reached by the player directly. `main.ts` calls `buildWorld`
once and gives `stepWorld` to the loop. The menu reaches the world only
through the settings store and the bridge.

## Start reading

`buildWorld.ts`, then `stepWorld.ts`. For the loading screen,
`openWhenReady.ts`, then `loadingStages.ts`. Each `build*.ts` is one part of the
world; read the one for the system you are changing.
