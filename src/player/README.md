# src/player

The player: the body that walks, jumps, climbs and swims, its camera, its keys
and health, and what it holds in its hands.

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
8. The feet are put on the height grid (`terrainFooting`). The ground is not
   a collision mesh.
9. Standing or not is decided (`isStandable`), and sliding nobody asked for is
   given back.

**Swimming** (`Swimming.ts`), in place of steps 2 to 9.

1. `takeOver` decides it each step. It starts in water deeper than 1.2 m
   (`MAX_WADE_DEPTH`) once the body is in it to the chest. It ends in water
   under 1.05 m, or once the body is mostly out. The margin stops the edge of
   deep water flickering between wading and swimming.
2. The keys set a stroke. W swims where you look, up and down included.
   Space rises and Shift dives, whatever the look; with either held, the look
   only steers. No keys: the body drifts up at 0.5 m/s.
3. The water brings the body to that speed in about 0.2 s, so a jump in
   carries on under the surface before it floats back up.
4. Nothing rises past floating height: feet 1.4 m under, eyes 22 cm out.
5. The move goes through the solver. Then `settleOnGround` lays the bed
   under the feet; a dive pressing into it stops there.
6. The speed is handed back to the legs, so wading out carries on from it.

Shift held from before the swim does not dive until it is let go: running
into a river must not take you under. `StrideTracker` hears no steps, jumps
or landings while swimming. `teleportTo` puts a body in deep water at
floating height, not on the bed (`feetPlacedAt`).

**Each drawn frame**, `SmoothedEye` places the camera between the last two
steps, and the mouse turns it.

**The hands** (`hands/`) draw what is on the bar, parented to the camera.
`aim/lookAtGround` finds the square of ground the hoe points at.

## Who reaches what

- **The player**, by keyboard and mouse, while the mouse is locked. The game
  is paused whenever it is not. In deep water W, Shift and Space swim.
- **Other systems** read the player: its eye, its feet, its strides. Only
  three things move it from outside: a boar's blow (`knockBack`), being
  carried home, and the save or the world's edge (`teleportTo`).

## Start reading

`Player.ts`, `attachPlayer.ts`, then `PlayerController.ts`. For water: `Swimming.ts`. For movement
rules: `stepOver.ts`, `fallPastWalls.ts`, `findLedge.ts`,
`standableGround.ts`. The root `README.md` sections "Player" and "Parkour"
have the measurements.
