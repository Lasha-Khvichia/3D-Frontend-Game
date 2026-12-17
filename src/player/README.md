# src/player

The player: the body that walks, jumps and climbs, its camera, its keys and
health, and what it holds in its hands.

## Main flows

**One step of movement** (`PlayerController.update`, 60 times a second).

1. A climb in progress moves the player along its path, and nothing else runs.
2. Space: a ledge in reach (`findLedge`) starts a climb (`ClimbMove`).
   Otherwise it is a jump, if the player is standing.
3. The keys set the speed: outright on the ground, only nudged in the air
   (`steerInAir`). Gravity is added.
4. The ground's rules shape the move: the slope limit, wading, deep water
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

**Each drawn frame**, `SmoothedEye` places the camera between the last two
steps, and the mouse turns it.

**The hands** (`hands/`) draw what is on the bar, parented to the camera.
`aim/lookAtGround` finds the square of ground the hoe points at.

## Who reaches what

- **The player**, by keyboard and mouse, while the mouse is locked. The game
  is paused whenever it is not.
- **Other systems** read the player: its eye, its feet, its strides. Only
  three things move it from outside: a boar's blow (`knockBack`), being
  carried home, and the save or the world's edge (`teleportTo`).

## Start reading

`Player.ts`, `attachPlayer.ts`, then `PlayerController.ts`. For movement
rules: `stepOver.ts`, `fallPastWalls.ts`, `findLedge.ts`,
`standableGround.ts`. The root `README.md` sections "Player" and "Parkour"
have the measurements.
