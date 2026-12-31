# src/audio/recorded

Sounds played from recordings. Every sound in the game can have one. A sound
with no file is made in code, so the game is whole with an empty folder.

## How it works

`takes/` holds the recordings, named `<what>-<number>.mp3`, for example
`stone-1.mp3`. `RecordedSounds` finds every file there by itself. The names it
knows are in `takeNames.ts`, and there are two kinds.

**Sounds heard one at a time.** Steps, strokes, splashes, birds, creaks, thunder,
doors, tools, boars.

1. As the game loads, `cutTake` cuts each file into its separate sounds: a
   recording of eight steps gives eight. The rules are in `cutRule`: a bird's
   notes stay together as one call, and thunder is never cut in two.
2. All are brought to one level.
3. Each time, one is picked at random, never the same twice running. More
   files of one sound (`bird-2.mp3`) mean more to pick from.

**Sounds that go on and on.** Rain, wind, leaves, crickets, fire, the murmur under
water, the sea, deep snow.

1. `makeLoop` cuts the silence off the ends, fades the end into the beginning
   so no seam is heard, and brings the loop to −23 LUFS. One file of each is
   used, the first to load.
2. `LoopMix` fades between the loops of one sound: a drizzle turns into a
   downpour, a breeze into a gale.
3. What has no file is left to the sound made in code. With a `downpour` and no
   `drizzle`, a light rain is still made in code.

## The files, and what to ask ElevenLabs for

Model `eleven_text_to_sound_v3`, and `eleven_text_to_sound_v2` for `door`, `shut`,
`douse`, `rush`, `mount`, `thump`, `rocket`, `ignite` and `boom`: v3 was refused for this region on 22 December 2026. A file with no length set
cost 17 credits that day, and a set length about 3.3 credits a second. Loops are
asked for with `loop: true`. The free plan often answers "busy", or keeps a file
waiting: try again later.

| File         | Seconds | In these words                                                                                                                                                                                                                          |
| ------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `grass`      |         | Footsteps walking on grass, leather boots, slow even pace, eight separate steps, close-mic                                                                                                                                              |
| `dirt`       |         | the same, on a dry packed earth path                                                                                                                                                                                                    |
| `sand`       |         | the same, on dry beach sand                                                                                                                                                                                                             |
| `stone`      |         | the same, on hard stone paving                                                                                                                                                                                                          |
| `wood`       |         | the same, on hollow wooden floorboards                                                                                                                                                                                                  |
| `snow`       | 14      | Single footsteps on firm packed snow, short crisp squeaky crunch, eight separate steps, a full second of silence between each, close-mic, no wind, no voice                                                                             |
| `ice`        |         | the same, on solid ice                                                                                                                                                                                                                  |
| `water`      |         | the same, through ankle-deep water, splashing                                                                                                                                                                                           |
| `mud`        |         | the same, on wet sticky mud, squelching                                                                                                                                                                                                 |
| `stroke`     |         | Swimming arm strokes in calm water, six separate strokes, soft swish and drips, no voice                                                                                                                                                |
| `splash`     |         | Person jumping into deep water, four separate big splashes with silence between, no voice                                                                                                                                               |
| `bird`       |         | One songbird calling, short whistled phrases with silence between, no other birds (three files)                                                                                                                                         |
| `creak`      |         | Old timber house beam creaking slowly, five separate creaks with silence between, close-mic                                                                                                                                             |
| `knock`      |         | Heavy timber beam settling, six separate dull knocks with silence between, close-mic                                                                                                                                                    |
| `crack`      | 10      | One close thunder strike, sharp tearing crack then a heavy rolling rumble, no rain                                                                                                                                                      |
| `rumble`     | 15      | One distant thunder peal, long low rolling rumble fading away, no rain                                                                                                                                                                  |
| `drizzle`    | 15      | Light rain, separate raindrops pattering on broad leaves and grass, close-mic, no thunder, no wind                                                                                                                                      |
| `downpour`   | 20      | Heavy rain on open grass and soil, dense even hiss, no thunder, no wind                                                                                                                                                                 |
| `roof`       | 15      | Heavy rain on a clay tile roof heard from the room below, muffled steady drumming                                                                                                                                                       |
| `hail`       | 12      | Hail falling on open ground, hard dense rattle, no thunder                                                                                                                                                                              |
| `breeze`     | 20      | Gentle steady wind over open meadow, soft airy, no birds                                                                                                                                                                                |
| `gale`       | 20      | Strong storm wind outdoors, deep howling gusts, no rain, no thunder                                                                                                                                                                     |
| `leaves`     | 15      | Broad tree leaves rustling in steady wind, close, no birds                                                                                                                                                                              |
| `needles`    | 15      | Wind through pine trees, soft high hiss of needles, no birds                                                                                                                                                                            |
| `crickets`   | 12      | Field crickets chirping on a warm still night, steady, no other animals                                                                                                                                                                 |
| `fire`       | 20      | Wood fire in a stone hearth, low flames and random crackles, close-mic                                                                                                                                                                  |
| `underwater` | 20      | Underwater ambience with the head below the surface, deep low muffled murmur, soft slow swells, a few faint bubbles, no music, no voice                                                                                                 |
| `door`       | 10      | Heavy old wooden cottage door pushed open, iron latch lifts with a small clack, then a short low natural hinge creak, four separate openings with a full second of silence between each, close-mic, dry, no music, no voice             |
| `shut`       | 7       | Heavy wooden cottage door closing into its frame, one solid dull wooden thud with a small iron latch click, four separate closings with a full second of silence between each, close-mic, dry, no creak, no music, no voice (two files) |
| `douse`      | 9       | Water poured on a small wood fire in a stone fireplace, a sharp steam hiss that fades away in under two seconds, then a full second of silence, repeated three times, close-mic, dry room, no music, no voice                           |
| `rush`       | 15      | Skydiver point of view, strong wind noise in the ears during free fall, constant broadband rushing air, full hissing roar, even loudness all the way, no hum, no tone, no engine, no music, no voice (loop)                             |
| `mount`      | 9       | Broom of dry birch twigs swept up quickly through the air, one soft rising whoosh with a light rustle of twigs, five separate times with a full second of silence between each, close-mic, dry, no music, no voice                      |
| `thump`      | 8       | Body in heavy clothes hitting hard ground after a fall, one dull heavy thud with a short rattle of dry twigs, four separate falls with a full second of silence between each, close-mic, dry, no voice, no music                        |

| File     | Seconds | In these words                                                                                                                                                                                                               |
| -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rocket` | 15      | Rocket engine burning at full thrust, heard from right behind it, deep constant roaring flame with a rough crackle on top, even loudness all the way, no launch, no fade, no alarm, no music, no voice (loop)                |
| `ignite` | 9       | Rocket engine igniting, short hiss of gas then a sudden heavy whoomp of flame bursting out, about one and a half seconds, three separate ignitions with a full second of silence between each, close-mic, no music, no voice |
| `boom`   | 6       | Sonic boom of a jet passing the speed of sound, one hard double crack followed by a deep low rolling rumble that fades away completely, open countryside, no engine, no music, no voice                                      |

**Still to be made.** The code plays these as made sounds until a file is there.
Loops are marked.

| File       | Seconds | In these words                                                                                                                                                                                                          |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `surf`     | 20      | Small waves washing up a sandy beach and drawing back, calm sea, close, no birds, no wind (loop)                                                                                                                        |
| `breakers` | 20      | Big storm waves breaking on a beach, deep constant roar, no wind, no thunder, no birds (loop)                                                                                                                           |
| `plough`   | 10      | Person pushing slowly through waist-deep loose snow, soft continuous crunching rush, no voice, no wind (loop)                                                                                                           |
| `shutter`  | 6       | Wooden window shutters swinging open and knocking the wall, four separate times with silence between                                                                                                                    |
| `bar`      | 6       | Heavy wooden beam sliding into iron brackets to bar a door, one thunk, four separate times with silence between                                                                                                         |
| `bolt`     | 5       | Small iron window bolt dropping into its keeper, light metal click, five separate times with silence between                                                                                                            |
| `kindle`   | 9       | Flint struck once on steel, then dry kindling catches fire with a soft whoosh and a few small crackles, about two seconds, then a full second of silence, repeated three times, close-mic, dry room, no music, no voice |
| `sword`    | 6       | Sword swung fast through the air, one short whoosh, six separate swings with silence between, no metal ring                                                                                                             |
| `cut`      | 5       | Sword blade hitting thick hide, short dull chop, five separate hits with silence between, no voice                                                                                                                      |
| `chop`     | 9       | Axe splitting a dry log on a wooden block, one sharp crack and the two halves falling, five separate blows with silence between, outdoors, no voices                                                                    |
| `hoe`      | 8       | Garden hoe biting into dry soil, thud and crumbling earth, six separate strikes with silence between, close-mic                                                                                                         |
| `scoop`    | 8       | Snow shovel pushed into deep snow and lifted, soft crunch, six separate scoops with silence between, close-mic                                                                                                          |
| `toss`     | 5       | Loose snow thrown off a shovel, soft airy swish, five separate throws with silence between                                                                                                                              |
| `heap`     | 6       | Shovelful of snow landing on snow, soft muffled thump, six separate times with silence between                                                                                                                          |
| `grunt`    | 8       | Wild boar grunting, low short rough grunts, six separate grunts with silence between, no other animals                                                                                                                  |
| `squeal`   | 6       | Wild boar squealing in pain, one short sharp squeal, three separate squeals with silence between, no other animals                                                                                                      |
| `sow`      | 6       | Handful of dry grain scattered onto loose soil, light pattering, five separate throws with silence between, close-mic, no voice                                                                                         |
| `pour`     | 9       | Water poured from a wooden bucket onto garden soil, short splash then soaking in, four separate pours with silence between, close-mic, no voice                                                                         |
| `fill`     | 9       | Wooden bucket dipped into a water barrel and filled, one gulp and rising gurgle, four separate times with silence between, close-mic, no voice                                                                          |
| `reap`     | 6       | Sickle cutting a handful of dry grain stalks, crisp slicing swish, straw falling, five separate cuts with silence between, no voice                                                                                     |
| `pull`     | 6       | Root vegetable pulled out of soil by its leaves, soft tearing and crumbling earth, five separate pulls with silence between, no voice                                                                                   |
| `eat`      | 6       | Person biting and chewing a raw turnip, crunchy, three separate short bites with silence between, close-mic, no voice                                                                                                   |
| `sleep`    | 8       | Person lying down on a straw mattress and pulling up a wool blanket, soft rustle, small wooden creak, three separate times with silence between, no voice                                                               |
| `click`    | 3       | Soft wooden button click for a game menu, six separate quiet clicks with silence between                                                                                                                                |

`snow` is the second take of it. The first ("the same, on deep crunchy snow") was
uneven: it cut into 17 pieces, three of which stopped while still loud, and the
steps sounded broken. The one in use has 16 even steps that all fade out.

`bird-2` was asked for as "One blackbird singing, short mellow fluting phrases"
and `bird-3` as "One great tit calling, bright two-note calls", with the same
ending. `splash` gave one splash, not four, so there are two more: `splash-2`,
"One person falling into deep water, single heavy splash, water falling back, no
voice", and `splash-3`, "One person jumping into a lake, single quick splash with
bubbles, no voice". The first words for `drizzle` ("soft even patter") gave a
hiss with no drops in it; asking for separate raindrops gave drops.

`douse` came as one hiss of eight seconds, not three. Three pieces of it were given a
fall of their own (`volume='exp(-2.1*t)':eval=frame`, from 0.9, 1.75 and 3.3 s) and
laid in a row with silence between. `shut-2` is two pieces of a second take, from 1.36
and 4.33 s.

`rush` is the second take; the first ("Air rushing past the ears at high speed") was one
low hum at 300 Hz. The middle of this one is dull, so only 9.75 to 14.97 s and then 0.03
to 3.9 s are used, joined over 0.08 s and levelled. `mount` had a hum under it (`highpass` at
350 Hz, twice), and gives eight sweeps. `thump` had a rumble (70 Hz, twice), and gives three.

Of `rocket` only 9.75 to 15 s and then 0 to 2.6 s are used, joined over 0.08 s: the middle
swelled. `ignite` is its first flame only, 0.35 to 2.4 s, with a fall of its own from 0.7 s
(`exp(-2.6*(t-0.7))`). `boom` is as it came.

## Before a new file is used

1. **Look at it** (`ffmpeg -lavfi showspectrumpic`): is the sound there, and
   what else is? The birds had a low rumble under them, taken off with
   `highpass=f=1100` twice. The sand had a long slide at 1.45 to 3.05 s, cut out.
2. **Count its cuts.** One step cut in two halves sounds like a stumble. Loose
   ground and water needed longer gaps in `cutRule`: snow gave 29 halves, now 16
   steps. Each must also have faded out by its end, or it sounds cut off.
3. **Look at how even a loop is**, second by second. One that swells is heard
   coming round again. These were levelled with
   `dynaudnorm=framelen=500:gausssize=7:altboundary=1:peak=0.6:maxgain=30`
   (without `altboundary=1` it fades the first seconds out): `gale`, `hail`,
   `breeze`, `leaves`, `needles`. `underwater` swung by 20 dB and needed
   `acompressor` before it.
4. **Take off what does not belong.** A rumble lay under `drizzle` (`highpass`
   at 300 Hz, twice), `crickets` (1,800 Hz, twice), `leaves` and `needles`
   (250 Hz, twice). The crackles of `fire` stood so far over its flames that
   they would have set off the limiter: `volume=18dB,alimiter=limit=0.16`.
5. **Measure it in the game** against the table in `src/audio/README.md`. The
   level is the `RECORDED` constant beside the code that plays it.

## `takes/` is not in git

The files are made with ElevenLabs. Its terms forbid sharing them as separate
sound files, and this repository is public. A fresh copy of the repository has
none and uses the sounds made in code. Files from the free plan are not for
commercial use, and the game must credit elevenlabs.io.

## Who reaches what

Nobody chooses between the two: a recording is used as soon as its file is
there. The Sound volume setting covers both.

## Start reading

`takeNames.ts`, `RecordedSounds.ts`, then `cutTake.ts` and `makeLoop.ts`. Who
plays them: every sound in `src/audio/`, for example `RainSound.ts` (loops) and
`BirdSong.ts` (one at a time).
