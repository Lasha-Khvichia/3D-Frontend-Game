# src/player/warmth

How warm the player is, how wet their clothes are, and what it feels like. The air
round them comes from `src/world/warmth/`.

## Main flows

**What it feels like** (`feltTemperature.ts`), in degrees of still, dry air.

1. The air at the feet, the waist and the face counts for 25, 40 and 35%. So a warm
   head over a cold floor is not yet warm.
2. Wind takes warmth (the wind-chill index of Canada and the United States), and the speed
   of the broom counts as wind. Over 10 °C it takes less and less.
3. Wet clothes cost 5 °C, and more in wind.
4. A fire's shine, the sun and running add to it. Legs deep in snow take up to 5 °C off.
5. In water it is the water's temperature less 17 °C: water takes warmth far faster
   than air.

**What is left of the warmth** (`BodyWarmth.ts`), 1 to 0. It goes slowly towards what
the felt temperature leaves a body with: all of it from 6 °C, none of it at −14 °C.
Cooling takes minutes, in water under one. Warming up takes about half a minute.

**Wet clothes.** The hardest rain soaks them in 35 s, a cloud in 90 s, water at once.
Falling snow does a fifth of what rain does. Standing in it to the hips soaks them in four minutes. Under a roof nothing falls on them. They dry in a
few minutes, and much faster by a fire or in the sun.

**What it costs** (`src/game/sufferCold.ts`).

| Warmth     | Name     | What happens                                                |
| ---------- | -------- | ----------------------------------------------------------- |
| over 0.62  | warm     | nothing                                                     |
| to 0.36    | chilly   | the strip over the health shows                             |
| to 0.10    | cold     | no healing, 12% slower, frost at the edges of the screen    |
| under 0.10 | freezing | 25% slower, 0.9 health a second, **down to 20, never less** |

The cold alone never knocks the player out. A boar or a fall may do the rest.

**Warm again.** By a fire, by the sun, by moving. Food gives 12% at once and may be
eaten for that alone. A night in bed, or being carried home, makes the player warm
and dry.

## Who reaches what

The player only. The save keeps `warmth` and `wet` (`warmthSection`).

## Start reading

`BodyWarmth.ts`, then `feltTemperature.ts`, then `src/game/feelTheAir.ts`.
