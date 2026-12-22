# src/audio

Every sound in the game: rain, wind, leaves, thunder, birds, crickets, house
creaks, fire, footsteps and water. Each plays its recording if there is a file
for it (`recorded/README.md`, which lists them all). If not, it is made in code
with Web Audio, from noise or tones shaped by filters.

## Main flows

**Wiring.** `src/game/buildSound.ts` builds one `SoundScape` and hands it the
weather, the clock, the trees, the hearths and the player's place.

**Every drawn frame** (real time, not the simulation step):

1. If the game is paused, `AudioPause` fades the sound out in 0.1 s and
   suspends the audio clock. Nothing plays behind the menu.
2. Otherwise the master gain moves to the volume setting.
3. `AmbientSounds` updates rain, wind and leaves (on the weather bus), and
   birds, crickets, creaks and the nearest fire (straight to the master).

**Events.** A lightning strike plays thunder when its sound would arrive, and
the weather bus dips to half under it. Footsteps come from `StrideTracker` in
the simulation step, with the ground named by `GroundSurfaces`. Falling into
water and swimming strokes come from `PlayerInWater`, also in the step
(`SoundScape.water`, `playWater.ts`).

**The chain to the speakers:** each sound, then the weather bus or the master
gain (the volume setting), then the limiter (`createLimiter.ts`), then the
speakers. A sound connected past the master escapes the volume setting.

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

A recording must land on the same numbers as the made sound it replaces.
Measure a new sound the same way before it ships: render it alone in an
`OfflineAudioContext`, weight it for the ear (K-weighting) and compare.

## Who reaches what

The player only: the Sound volume slider in the pause menu (`SoundSettings`),
through `SettingsBinder` to `SoundScape.setVolume`. Nothing plays until the
player clicks or presses a key, because browsers hold sound until then.

## Start reading

`SoundScape.ts`, then `AmbientSounds.ts`, then any one sound such as
`RainSound.ts`. The root `README.md` "Sound" section has every measurement.
