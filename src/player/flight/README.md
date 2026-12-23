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

1. `W` flies where you look, up and down included. Level it is 13 m/s, a horse's
   gallop. A dive gathers speed (up to 1.9 times that) and keeps some of it
   after. A climb costs it. No key: it slows down and hangs in the air. `S` brakes.
2. `A` and `D` drift, Space rises and Shift sinks, 6 m/s each. Shift held from
   before the flight does nothing until it is let go.
3. From 220 m over the ground it tires, and at about 240 m it rises no more
   (`climbLeft`).
4. The air's own speed (`air`) is added. The rider cannot stop it.
5. The move goes through `moveWithCollisions` and then `settleOnGround`, like
   walking. A wall or the ground takes the speed that went into it, and `hit`
   says how hard it was.

**The air** (`blowOn.ts`). A function of the clock, like all the weather.

1. The broom holds its place in wind up to 3 m/s. Everything over that carries it.
2. A third of the wind is felt at the ground, and all of it from 120 m up. So a
   storm can be crossed low, and not high.
3. From 9 m/s felt, gusts heave, veer and roll it. Under a roof there is no wind.
4. Rain and snow take up to 30% of its speed.
5. At the edge of the world a wind blows back in (`WorldEdge.windAt`): it starts
   80 m before the line where a swimmer is put back on the beach.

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

## Rules that fail silently

- **Keep the brooms on `handMaterial`**, the plain material of every held tool. Its
  shaders are there from loading, so the first take-off builds none (measured: no
  frame over 34 ms). A material of another kind must be drawn while loading.
- **Do not raise `FASTEST` (40 m/s) without measuring.** At 60 m/s the ground
  ahead was not ready in time on the Crescent, and the slowest frames took 74 ms.
- **What follows the player must ask how high they are.** The shadows
  (`aimShadows`), the grass (`grassEye`), the wet ground and the mini-map all
  took the rider's place for the ground's, and each was wrong from the air.

## Who reaches what

The player, with `B` or a click, once the broom is on them. It is in the starting
kit, and an older save gets it once. A save never holds a flight: one written in
the air is loaded on the ground below.

## Start reading

`BroomFlight.ts`, then `src/game/rideBroom.ts`, `blowOn.ts` and `broomSpeeds.ts`.
The measurements are in the root `README.md`, "Flying on the broom".
