# src/audio

Every sound in the game: rain, wind, leaves, the sea, thunder, birds, crickets,
house creaks, fire, footsteps, water, doors, tools, boars, the broom and the menu's click,
and all of them as heard from under water. Each plays its recording if there is a file
for it (`recorded/README.md`, which lists them all). If not, it is made in code
with Web Audio, from noise or tones shaped by filters.

## Main flows

**Wiring.** `src/game/buildSound.ts` builds one `SoundScape` and hands it the
weather, the clock, the trees, the hearths and the player's place.

**Every drawn frame** (real time, not the simulation step):

1. If the game is paused, `AudioPause` fades the sound out in 0.1 s and
   suspends the audio clock. Nothing plays behind the menu.
2. Otherwise the master gain moves to the volume setting.
3. `UnderwaterHearing` is told whether the player's eyes are under water.
4. `AmbientSounds` updates rain, wind, leaves, the sea, birds, crickets, creaks,
   the nearest fire, deep snow being pushed through and the air rushing past a
   flier (`RushSound`) and the rocket's roar (`RocketSound`), each into its group's
   channel.

**Events.** A lightning strike plays thunder when its sound would arrive, and
the weather bus dips to half under it. Footsteps come from `StrideTracker` in
the simulation step, with the ground named by `GroundSurfaces`. Its ray must leave out the
player's own body, or every built thing, and deep snow, sounds like wood. Falling into
water and swimming strokes come from `PlayerInWater`, also in the step
(`SoundScape.water`, `playWater.ts`).

**What is done once** (`deeds/`):

1. A door, a fire, a boar, the hoe or falling snow tells its listener, wired in
   `src/game/hearDeeds.ts`. The sword, the shovel, the farm work, eating and
   going to bed call `SoundScape.deed` where they happen (`fight`, `shovelSnow`,
   `workTheField`, `fillBucket`, `eatHeld`, `goToBed`, `rideBroom`).
2. `SoundScape.deed(what, strength, place)` works out how far off it is and on
   which side. With no place it is in the player's own hands.
3. `DeedSound` plays its recording, or makes it from its line in
   `deedRecipes.ts`. A new deed is one line there, one in `deedGroups.ts`, a cut
   rule in `takeNames.ts`, and the call.

**Wood creaking** (`playCreak.ts`), for doors, shutters and house beams with no
recording: separate ticks, unevenly spaced, each ringing through three
resonances. Keep them under about 25 a second. Faster, the ear stops hearing
ticks and hears one low note: the first door was a 42 Hz buzz.

**The sea** (`sea/SeaSound.ts`) follows `SoundWorld.sea()`: metres to the water's
edge, its side, the waves' height, where the wash is on its way up the
beach, and how much of the water is open: under ice it is quiet.

**The menu's click** (`listenForMenuClicks.ts`) has an audio clock of its own: the
game's is stopped while the menu is open.

**The chain to the speakers:** each sound, then its group's channel
(`SoundMixer`), then the weather bus for rain, wind, leaves and the sea, then
the hearing stage (`UnderwaterHearing`), then the master gain (the main volume),
then the limiter (`createLimiter.ts`), then the speakers. A sound connected past
its channel escapes its slider.

**The groups** (`SoundMixer.ts`), each with a slider in the menu:

| Group     | Slider          | What is in it                                          |
| --------- | --------------- | ------------------------------------------------------ |
| weather   | Weather         | rain, hail, wind, leaves, thunder, the air in flight   |
| footsteps | Footsteps       | steps, jumps, landings, pushing through deep snow      |
| water     | Sea and water   | beach waves, splashes, strokes, the murmur under water |
| animals   | Animals         | birds, crickets, boars                                 |
| houses    | Doors and fire  | doors, shutters, bolts, creaks, hearths, steam, bed    |
| tools     | Tools and sword | sword, cuts, hoe, shovel, farm work, eating, rocket    |
| (none)    | Menu clicks     | the menu's click, which has an audio clock of its own  |

A group can have several ways in: the sea goes through the weather bus, a splash
through the water, and one slider moves both. 100% is the loudness the game is
balanced at and also the most, so no mix of sliders can hurt. A deed's group is
its line in `deeds/deedGroups.ts`. A new group needs a name in `SoundGroup`, a
setting ending in `Volume`, a line in `SettingsBinder`, and a row in
`src/ui/volumeRows.ts`.

**Under water** (`UnderwaterHearing.ts`):

1. `buildSound` asks whether the camera is below the surface, waves included. It
   must be the camera: `eye` is the middle of the body, which is under water at
   every swim.
2. What comes from above (`fromAbove`) loses everything over 420 Hz, and 4 dB.
   What happens in the water (`inWater`: splashes and strokes) keeps its notes
   up to 1,100 Hz.
3. A low murmur of the water itself is heard, only there.
4. It fills and clears in about a fifth of a second. In the air the stage
   changes nothing: a sound comes out of it sample for sample the same.

A new sound connects to its group's channel, which leads to `fromAbove` or
`inWater`. Never connect it straight to the master, or it stays sharp under water.

## How loud each sound is

The mix is set by measured loudness (LUFS), never by gain or peak: a steady
hiss is far louder than a click of the same peak. At full volume:

| Sound                       | LUFS          |
| --------------------------- | ------------- |
| Walking step                | about −35     |
| Swimming stroke             | about −37     |
| Splash, small to large      | −32 to −23    |
| Birds, crickets             | −36, −32      |
| Drizzle, rain, downpour     | −37, −29, −25 |
| Hail                        | −21           |
| Sea, calm to a storm        | −32 to −21    |
| Deep snow pushed aside      | −37 to −31    |
| Door, its slam, shutter     | −33, −29, −33 |
| Bar, bolt                   | −31, −35      |
| Fire put out, fire lit      | −32, −33      |
| Sword's swing, a cut        | −34, −29      |
| Hoe                         | −31           |
| Shovel: scoop, throw, heap  | −33, −38, −32 |
| Sow, reap, pull             | −38, −32, −33 |
| Pour, fill the bucket       | −34, −32      |
| Eat, go to bed              | −36, −38      |
| Boar: grunt, squeal         | −28, −24      |
| Menu click                  | −38           |
| Air in flight, 13 to 26 m/s | −34 to −23    |
| Take off, a hard knock      | −33, −27      |
| Rocket: lit, burning        | −20, −20      |
| Rocket: the sonic boom      | −14           |
| Thunder at its loudest      | −14           |
| Gale                        | −20           |
| Fire, right beside it       | −32           |
| Downpour under a roof       | −37           |
| Murmur under water          | −35           |

The farm work, eating and the bed have made sounds only, on average within 1 dB
of these numbers. Before that they were up to 10 dB too loud: `made` in
`deedRecipes.ts` is what brings a sound to its `loud`, and 1 is only a guess.

A recording must land on the same numbers as the made sound it replaces.
Measure a new sound the same way before it ships: render it alone in an
`OfflineAudioContext`, weight it for the ear (K-weighting) and compare.

## Where a recording's level is set

`RecordedSounds` brings every single sound to one level, and every loop to
another. The class that plays it then sets how loud it is in the game:

| Sound          | Constant                         | Loudest 0.4 s, LUFS: made, recorded |
| -------------- | -------------------------------- | ----------------------------------- |
| Footsteps      | `RECORDED` in `FootstepSound.ts` | −47 to −36, −41 to −37              |
| Splash, stroke | `WATER_LEVEL` in `SoundScape.ts` | big splash −22.5, −23.5             |
| Birds          | `RECORDED` in `BirdSong.ts`      | −28, −30                            |
| Creak, knock   | `RECORDED` in `HouseCreaks.ts`   | −35, −33 and −43, −40               |
| Thunder        | `RECORDED` in `playThunder.ts`   | at 300 m −16, −15                   |
| Rain           | `RECORDED` in `RainSound.ts`     | downpour −25, −24                   |
| Hail           | the same                         | −21, −20                            |
| Under a roof   | `RECORDED_INDOOR_SHARE` there    | downpour −41, −37                   |
| Wind           | `RECORDED` in `WindSound.ts`     | at 18 m/s −22, −22                  |
| Leaves         | `RECORDED` in `LeafRustle.ts`    | at 12 m/s −26, −24; pines −28, −27  |
| Crickets       | `RECORDED` in `CricketChorus.ts` | −30, −31                            |
| Fire           | `RECORDED` in `FireSound.ts`     | −30, −29                            |
| Sea            | `CALM`, `STORM` in `SeaSound.ts` | −32 to −21, no recording yet        |
| Deep snow      | `LOUDEST` in `PloughSound.ts`    | −31, no recording yet               |
| Deeds, click   | `recorded` in `deedRecipes.ts`   | as above, for those with a file     |

Close thunder (`crack`) and distant thunder (`rumble`) have a level each. A
recorded sound fades out over its last 15%, so a long one never stops dead.

## Who reaches what

The player only: the eight sliders under Sound in the pause menu
(`SoundSettings`), through `SettingsBinder` to `SoundScape.setVolumes`. The game is
silent while the menu is open, so a change is heard on Resume. Nothing plays until the
player clicks or presses a key, because browsers hold sound until then.

## Start reading

`SoundScape.ts`, then `AmbientSounds.ts`, then any one sound such as
`RainSound.ts`. The root `README.md` "Sound" section has every measurement.
