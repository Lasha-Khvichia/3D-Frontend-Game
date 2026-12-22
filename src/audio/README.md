# src/audio

Every sound in the game: rain, wind, leaves, thunder, birds, crickets, house
creaks, fire, footsteps, water, and all of them as heard from under water. Each plays its recording if there is a file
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
4. `AmbientSounds` updates rain, wind and leaves (on the weather bus), and
   birds, crickets, creaks and the nearest fire (straight to the hearing stage).

**Events.** A lightning strike plays thunder when its sound would arrive, and
the weather bus dips to half under it. Footsteps come from `StrideTracker` in
the simulation step, with the ground named by `GroundSurfaces`. Falling into
water and swimming strokes come from `PlayerInWater`, also in the step
(`SoundScape.water`, `playWater.ts`).

**The chain to the speakers:** each sound (rain, wind and leaves through the
weather bus), then the hearing stage (`UnderwaterHearing`), then the master gain
(the volume setting), then the limiter (`createLimiter.ts`), then the speakers.
A sound connected past the master escapes the volume setting.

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

A new sound connects to `fromAbove` or `inWater`, never straight to the master,
or it stays sharp under water.

## How loud each sound is

The mix is set by measured loudness (LUFS), never by gain or peak: a steady
hiss is far louder than a click of the same peak. At full volume:

| Sound                   | LUFS          |
| ----------------------- | ------------- |
| Walking step            | about −35     |
| Swimming stroke         | about −37     |
| Splash, small to large  | −32 to −23    |
| Birds, crickets         | −36, −32      |
| Drizzle, rain, downpour | −37, −29, −25 |
| Hail                    | −21           |
| Thunder at its loudest  | −14           |
| Gale                    | −20           |
| Fire, right beside it   | −32           |
| Downpour under a roof   | −37           |
| Murmur under water      | −35           |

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
| Creak, knock   | `RECORDED` in `HouseCreaks.ts`   | −34, −33 and −43, −40               |
| Thunder        | `RECORDED` in `playThunder.ts`   | at 300 m −16, −15                   |
| Rain           | `RECORDED` in `RainSound.ts`     | downpour −25, −24                   |
| Hail           | the same                         | −21, −20                            |
| Under a roof   | `RECORDED_INDOOR_SHARE` there    | downpour −41, −37                   |
| Wind           | `RECORDED` in `WindSound.ts`     | at 18 m/s −22, −22                  |
| Leaves         | `RECORDED` in `LeafRustle.ts`    | at 12 m/s −26, −24; pines −28, −27  |
| Crickets       | `RECORDED` in `CricketChorus.ts` | −30, −31                            |
| Fire           | `RECORDED` in `FireSound.ts`     | −30, −29                            |

Close thunder (`crack`) and distant thunder (`rumble`) have a level each. A
recorded sound fades out over its last 15%, so a long one never stops dead.

## Who reaches what

The player only: the Sound volume slider in the pause menu (`SoundSettings`),
through `SettingsBinder` to `SoundScape.setVolume`. Nothing plays until the
player clicks or presses a key, because browsers hold sound until then.

## Start reading

`SoundScape.ts`, then `AmbientSounds.ts`, then any one sound such as
`RainSound.ts`. The root `README.md` "Sound" section has every measurement.
