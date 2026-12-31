# src/world/water

Water that moves: the sea's waves, which grow to 7 m in a storm, and the
rings, wake, foam and splashes the player makes in the sea and in rivers.

## Main flows

**The sea, every step** (`SeaWaves.update`, called from `stepWorld` before the
player moves).

1. `seaHeightAt` works out how high the sea runs from the wind of the hours
   round now. It is a function of the date, like the weather: nothing is saved.
2. `shareSea` shares that height among ten waves, 3 to 118 m long. A breeze
   raises the short ones only, a storm the long ones.
3. Each wave moves on at the speed real water gives its length.
4. Ice on the sea lowers them, down to nothing under a closed sheet (`openShare`).
5. `SeaBedMap` follows the player: how deep the sea is round them, 3 km wide,
   from the coarse ground. `shoreRules` lowers every wave in the shallows and
   ends it at the shore, so no storm reaches the land.

**The sea, every drawn frame** (`SeaWaves.present`, from `presentWorld`). The
waves are placed at the moment between two steps that the eye is drawn at,
and the sea's disc (`createSeaDisc`) is moved under the eye.

**Drawing** (`WaterPlugin`, on the sea's and the rivers' material). The shader
raises the disc's vertices, works the light out again for every pixel, and
adds small roughness (`createFineWater`), foam, a mirrored sky and clear
shallows. In a high sea, lines of foam roll in over the shallows, one about
every 9 m (`waterLook.ts`). Rivers take the same without the waves. Ice (`../weather/snow/ice/`) is drawn on both by a
plugin of its own; the waves, the foam and the rings fade out as the water closes.

**A body in the water, every step** (`PlayerInWater`, after the player moves).

1. The water the body leaves rises, and the water it enters is pushed aside.
2. A fall, a wading foot or a swimming arm adds a push, foam, drops
   (`SplashDrops`) and a sound.
3. `RipplePool` moves the 24 m of water round the player on by one step of the
   wave equation (`rippleStep`). Rings bounce off banks. The pool sleeps when
   the water is still.

**Floating.** `WinterGround.useWaves` adds the waves to the water's surface and
gives their motion, and `Swimming` moves the body with it. The terrain's own
`waterSurfaceAt` stays the still level, for roads, stones and maps.

## Rules that fail silently

- **The waves are one formula in three places**: `SeaWaves`, `waterGlsl.ts` and
  `waterWgsl.ts`. If they differ, the swimmer floats off the water.
- **The disc's ring gap is part of the shader** (`RING_GAP`): waves too short
  for the gaps between rings are left out there, or the far sea flickers.
- **A raw texture does not repeat unless told to.** The whole sea read one
  texel, with no error, until `createFineWater` set `WRAP_ADDRESSMODE`.
- **Rivers are drawn before the sea and keep their depth.** The sea's sheet runs
  on under a river whose bed is cut low, and its foam showed through.
- **Never change a wave's length while playing.** Every crest would jump.

## What it costs

Measured on an RTX 4050, 1902 × 984, WebGPU, frame limit off: 0.3 to 0.4 ms a
frame more than the flat sea. The pool costs 0.2 ms a step and 0.3 ms a frame
while the water round the player moves. Falling in and diving build no new
pipelines.

## Who reaches what

Only the player stirs the water, and only the weather sizes the sea: the
Weather setting in the pause menu can hold a storm. Boars and boats do nothing
to the water yet.

## Start reading

`src/game/buildWater.ts`, then `SeaWaves.ts` for the sea, or
`PlayerInWater.ts` and `RipplePool.ts` for the player. `waterField.ts` is what
they hand to the shaders.
