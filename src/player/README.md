# src/player

The player: the body that walks, jumps, climbs, swims and flies, its camera, its
keys and health, and what it holds in its hands.

## Main flows

**One step of movement** (`PlayerController.update`, 60 times a second).

1. A climb in progress moves the player along its path, and nothing else runs.
   In water too deep to wade, a swim stroke moves them instead (see below).
2. Space: a ledge in reach (`findLedge`) starts a climb (`ClimbMove`).
   Otherwise it is a jump, if the player is standing.
3. The keys set the speed: outright on the ground, only nudged in the air
   (`steerInAir`). Gravity is added.
4. The ground's rules shape the move: the slope limit and wading
   (`fitMoveToGround`).
5. Babylon's solver moves the body against houses, trees, stones, barrels and
   bridges (`moveWithCollisions`).
6. A fall cut short against a wall is finished straight down
   (`fallPastWalls`). Without this, the player hung on walls.
7. A move blocked by something low is tried again from 0.4 m up
   (`stepOver`). Only onto somewhere standable, and only over something no
   taller than the step.
8. The feet are put on the height grid (`terrainFooting`), or on the snow over it that
   carries them. The ground is not a collision mesh.
9. Standing or not is decided (`isStandable`), and sliding nobody asked for is
   given back.

**In snow.** The ground says how high it bears the feet (`footingAt`), how much of a walk
and of a jump is left (`paceAt`, `jumpAt`), and how it brakes a fall (`slowFall`). All of it
goes by weight (`src/world/weather/snow/README.md`). Anything that puts the player down
somewhere asks `restingAt`, never `heightAt`, or they start inside the snow.
`riseOutOfSnow` does that once for a loaded game, before the first picture.

**Swimming** (`Swimming.ts`), in place of steps 2 to 9.

1. `takeOver` decides it each step. At sea that is about 27 m from the beach.
   It starts in water deeper than 1.2 m
   (`MAX_WADE_DEPTH`) once the body is in it to the chest. It ends in water
   under 1.05 m, or once the body is mostly out. The margin stops the edge of
   deep water flickering between wading and swimming.
2. The keys set a stroke. W swims where you look, up and down included.
   Space rises and Shift dives, whatever the look; with either held, the look
   only steers. No keys: the body drifts up at 0.5 m/s. Within 60 cm of the
   surface it floats up at 2 m/s unless it is diving, or a wave that covered
   the face would keep it covered.
3. The water brings the body to that speed in about 0.2 s, so a jump in
   carries on under the surface before it floats back up.
4. Nothing rises past floating height: feet 1.4 m under, eyes 22 cm out.
5. The water's own movement is added (`Ground.waterMotionAt`): a wave lifts
   the body, carries it forward and sets it down. Less of it reaches a diver.
6. The move goes through the solver. Then `settleOnGround` lays the bed
   under the feet; a dive pressing into it stops there.
7. The speed is handed back to the legs, so wading out carries on from it.

**Out of the water onto ice.** A swimmer at the edge of ice that holds climbs onto it
(`iceEdge.ts`). Under a closed sheet there is no way up but where it is open.

Shift held from before the swim does not dive until it is let go: running
into a river must not take you under. `StrideTracker` hears no steps, jumps
or landings while swimming. `teleportTo` puts a body in deep water at
floating height, not on the bed (`feetPlacedAt`).

**Flying on the broom** (`flight/`) also takes the place of steps 2 to 9. It has its
own guide: `flight/README.md`. While it flies, `B` in `toggleBroom` ends it, and
`takeKnocks` hands over how hard the body hit something.

**Falls hurt** (`knockHarm.ts`), on foot as well. A fall of up to 11 m is free: a jump
off any roof in the village. 25 m costs about half of the health, and 41 m all of it.
A fall into deep water costs nothing.

**The fly camera** (`C`, `FlyCamera.ts`). The player stands still and the
same keys fly a camera instead.

1. `C` starts it at the player's eyes, looking the same way (`begin`).
2. Each step, W A S D fly where it looks, Space goes up, Shift down. The
   wheel multiplies the speed by 1.25 a notch, from 2 to 50 m/s (10 to start).
3. It goes through everything but the ground, stays 0.4 m above it, and never
   goes further than 150 m from the player, where the world stops being built.
4. Each drawn frame it turns by the mouse with the player's own sensitivity
   (`PlayerController.takeTurn`) and is drawn between its last two steps.
5. `C` again puts the view back in the eyes. Escape pauses, as in the eyes.

**The eyes never draw the body** (`OWN_BODY_LAYER`). The eyes are drawn
between the last two steps and the body stands at the newest, so at speed the
eyes fall behind it: at the top travel speed, a sprint is 1.07 m a step, and
the body ran on ahead of the camera. The fly camera and the mini-map still
draw it, and it still casts its shadow.

What is in the hands, and the aiming mark, carry `EYES_ONLY_LAYER`: they are
drawn over the whole world, and the fly camera's mask leaves them out.

**Loading builds the fly camera's pipelines.** The eyes draw into the god
rays' texture while the sun is near the view; the fly camera draws straight
to the screen. On WebGPU each needs its own pipeline for every material, so
the first press of `C` froze the game for 1.1 s. Once the world is ready,
`attachPlayer` draws one frame through the fly camera, behind the menu.

**Each drawn frame**, `SmoothedEye` places the camera between the last two
steps, and the mouse turns it.

**The hands** (`hands/`) draw what is on the bar, parented to the camera.
`aim/lookAtGround` finds the ground the hoe points at, or the snow the shovel does.
The shovel has a round of its own (`ShovelWork`): dig, hold, throw. `shovelPoses`
places it at each moment, and the snow lies on its blade for as long as it is held.
`SwordSwing` says when a swing begins, for its sound, and when it bites.
`PlayerController.setBurden` slows the walk while the hands are full or working.
The sickle, the bucket, the seed pouch and the turnip are made in code
(`createSickle`, `createBucket`, `createSeedPouch`, `createTurnip`) and shown by
`FarmThings`. `ToolDip` tips whatever is held down and back when it is used on the
field. The water in the bucket is scaled the same on every side: scaled unevenly it
needs a shader of its own, and the first bucket in hand cost a frame of 100 ms.

**What the player looks at** (`aim/`). `lookAtGround` finds a point on the ground.
`squarelyAt` says how directly the player faces a thing: fires and barrels use it.
`lookReachesBox` says whether the look meets a box: the bed uses it.

**Health** (`Health.ts`) comes back by itself after five seconds unhurt. Food gives
some back at once (`heal`). A night in bed gives all of it (`refill`).

**The dark screen** (`Blackout.ts`) is one fade for two things: knocked down by a
boar, and asleep. `start` takes the words to show and what to do in the dark. It is
done 0.8 s before the light comes back, which hides the work a new place and a new
hour bring.

**The cold** (`warmth/`) has its own guide: `warmth/README.md`. A cold player walks
slower (`PlayerController.setVigour`), does not heal, and freezing takes health down to 20
(`Health.wear`).

## Who reaches what

- **The player**, by keyboard and mouse, while the mouse is locked. The game
  is paused whenever it is not, in the eyes and in the fly camera alike. In
  deep water W, Shift and Space swim; with `C` they fly the camera. `B` takes
  off on the broom and gets off it.
- **Other systems** read the player: its eye, its feet, its strides. Only
  four things move it from outside: a boar's blow (`knockBack`), lightning
  (`strikeDown`, which drops it off the broom), being
  carried home or getting out of bed, and the save or the world's edge (`teleportTo`).

## Start reading

`Player.ts`, `attachPlayer.ts`, then `PlayerController.ts`. For water: `Swimming.ts`. For the broom: `flight/BroomFlight.ts`. For `C`: `attachPlayer.ts`, `FlyCamera.ts`. For movement
rules: `stepOver.ts`, `fallPastWalls.ts`, `findLedge.ts`,
`standableGround.ts`. The root `README.md` sections "Player" and "Parkour"
have the measurements.
