# src/player/flight

Flying on the broom: how it moves, what the wind and the lightning do to it, and
how it is drawn.

## Main flows

**Taking off and getting off** (`src/game/rideBroom.ts`, each step).

1. `B` asks for it, or a left click with the broom in hand. The broom only has
   to be carried, in the bag too. It does not work in the dark of a blackout, or
   with the eyes under water.
2. `BroomFlight.begin` keeps the speed the body already has. A run carries on,
   and a fall is caught and turned into flight.
3. `B` again gets off, at any height. Then it is a fall, and a fall can hurt.
4. Coming down slowly onto the ground, a roof or a branch ends the flight
   (`endOf`): under 5 m/s, with Space not held. Sinking 0.7 m into deep water
   ends it too, and the player swims.

**One step of flight** (`BroomFlight.fly`, in place of walking).

1. `W` flies where you look, up and down included, in one of three gears
   (`broomSpeeds.ts`):

   | Keys                 | Gear   | Level   | At most |
   | -------------------- | ------ | ------- | ------- |
   | W                    | plain  | 13 m/s  | 40 m/s  |
   | W with Alt held      | fast   | 40 m/s  | 60 m/s  |
   | Z or X with Alt held | rocket | 340 m/s | 340 m/s |

   A dive gathers speed (up to 1.9 times) and keeps some of it after. A climb costs
   it. No key: it slows down and hangs in the air. `S` brakes. The rocket burns by
   itself until Alt is let go.

2. `A` and `D` drift, Space rises and Shift sinks, 6 m/s each, 15 with Alt. Shift
   held from before the flight does nothing until it is let go.
3. At 4,200 m above the sea the air is too thin and it rises no more (`CEILING`,
   `climbLeft`). That is over the tops of the clouds, which lie from 1,400 to 3,600 m.
4. From 60 m/s an air cushion lifts it over the ground ahead (`airCushion.ts`), 20 m
   clear at full speed: nobody can steer over a hill 300 m off. A rocket still
   crashes into what the ground does not show, and is stopped short of the end of
   the world (`WorldEdge.roomAhead`).
5. The air's own speed (`air`) is added. The rider cannot stop it.
6. The move goes through `moveWithCollisions` and then `settleOnGround`, like
   walking. A wall or the ground takes the speed that went into it, and `hit`
   says how hard it was.

**The air** (`blowOn.ts`). A function of the clock, like all the weather.

1. The broom holds its place in wind up to 3 m/s. Everything over that carries it.
2. A third of the wind is felt at the ground, and all of it from 120 m up. So a
   storm can be crossed low, and not high.
3. From 9 m/s felt, gusts heave, veer and roll it, and so does the air in any cloud.
   Under a roof there is no wind.
4. Warm air going up lifts it, up to 4 m/s, and the air between sinks it a little
   (`AirHere.rises`, from `src/world/warmth/risingAir.ts`). In a storm cloud it is 11.
5. Rain and snow take up to 30% of its speed, but not from a rocket.
6. At the edge of the world a wind blows back in (`WorldEdge.windAt`): it starts
   80 m before the line where a swimmer is put back on the beach. High up the sky is
   open for 5 km more, because most clouds stand there. A floor of air under it
   (`floorAt`) keeps the flier over the empty sea.

**Lightning** (`drawLightning.ts`). Each strike asks the flier before it is
shown. From 45 m up it may take them: more often the higher, half of all strikes
from 220 m. The strike is then moved beside the rider, costs 35 health, and the
broom is dead for 1.2 s, a fall of 15 m. After that `B` catches it, and the broom is
level again about 25 m under the strike. That is why nobody under 45 m is struck.

**What hurts** (`../knockHarm.ts`, taken off in `src/game/fight.ts`).

| Knock                   | Free up to         | Then, for each m/s more |
| ----------------------- | ------------------ | ----------------------- |
| A fall, on foot as well | 22 m/s, about 11 m | 5 health                |
| A crash on the broom    | 11 m/s             | 2.5 health              |
| Lightning               |                    | 35 health               |

**What is drawn.**

1. `createBroom` makes the broom in code: a crooked ash handle, 42 birch twigs,
   willow ties, leather.
2. `HeldBroom` is the rider's own view of it. In flight it lies in a frame turned
   back by the head's tilt, so looking round does not move it. A lantern on the
   belt or in the hand hangs from its nose.
3. `BodyBroom` is the one under the body, for the fly camera, the mini-map and
   the shadow on the ground.
4. `BroomLean` leans it into turns and gives its nose, drawn between two steps.
   The Head bob setting scales the lean and the widening view.
5. `AirStreaks` are the lines of air that rush past a rocket.

**What a rocket asks of the world.** Over 42 to 60 m/s the grass and the shape of the
snow fade out, and come back when it is slow again (`src/world/NearDetail.ts`): nobody
can see them, and laying the grass out again every step took 13 ms.

## Rules that fail silently

- **Keep the brooms on `handMaterial`**, the plain material of every held tool. Its
  shaders are there from loading, so the first take-off builds none (measured: no
  frame over 34 ms). A material of another kind must be drawn while loading.
- **The rocket is as fast as the ground can be built.** Measured at 340 m/s: 250
  flights on each map with no crash into bare ground, and on the Crescent 99 frames
  in 100 under 11.3 ms. Raise it only after measuring both again.
- **Alt opens menus and overlays in Windows.** The NVIDIA overlay takes Alt+Z, which is
  why Alt+X lights the rocket as well.
- **What follows the player must ask how high they are.** The shadows
  (`aimShadows`), the grass (`grassEye`), the wet ground and the mini-map all
  took the rider's place for the ground's, and each was wrong from the air. The
  weather asks too: `weather.state` is on the ground, `weather.aloft` where they are.

## Who reaches what

The player, with `B` or a click, once the broom is on them. It is in the starting
kit, and an older save gets it once. A save never holds a flight: one written in
the air is loaded on the ground below.

## Start reading

`BroomFlight.ts`, then `src/game/rideBroom.ts`, `blowOn.ts` and `broomSpeeds.ts`.
The measurements are in the root `README.md`, "Flying on the broom".
