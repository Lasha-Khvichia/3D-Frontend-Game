# src/world/warmth

How warm the air is and which way it goes: in each house, in the valleys at night,
and in the warm air a broom can ride. What it does to the player is in
`src/player/warmth/README.md`.

## What each file knows

| File        | What it works out                                                  |
| ----------- | ------------------------------------------------------------------ |
| `RoomAir`   | one room's air, in two layers, and its walls                       |
| `airFlows`  | how much air a fire lifts, and how much goes through an open door  |
| `roomShape` | a house's floor, height and heat loss, from its blueprint          |
| `HouseAir`  | every house's room, joined to its fire, door and windows           |
| `coldPool`  | cold night air that gathers in the hollows                         |
| `risingAir` | air that rises over warm ground and inside clouds                  |
| `AirHere`   | the air where the player is: at the face, the waist and the feet   |
| `roomFlow`  | which way the air goes at one point in a room, for the eye         |
| `RoomDust`  | specks of dust carried by it, amber where warm, blue where cold    |
| `DoorMist`  | mist at an open door in winter: in along the floor, out at the top |
| `Breath`    | the player's breath in cold air                                    |

## Main flows

**Warm air goes up, cold air lies on the floor** (`RoomAir.update`). A room is two
layers of air with a line between them (`level`).

1. The fire warms the air over it. That air rises and takes more air from the low
   layer with it, so the high layer grows and the line comes down (`plumeFlow`).
2. The walls and the roof cool the high layer. What they cool sinks back down
   (`sinkingFlow`), so the line stops where the two are equal.
3. The chimney draws room air out. The same amount of cold air comes in at the floor.
4. Through an open door warm air leaves at the top and cold air comes in at the
   bottom, both at once, faster with wind and with a bigger difference
   (`openingSpeed`). An open window does it from its sill up.
5. On a hot day it is the other way round: hot air comes in at the top, and the
   cool air stays on the floor.
6. The walls warm and cool slowly. They keep a room warm for a while after the fire
   is out, and warm it again after the door is shut.

The room's air runs on the game's clock, but at a sixth of it (`AIR_PACE`). At the
clock's own 72 times real time an opened door would empty a room in an instant.

**Every step** (`src/game/feelTheAir.ts`).

1. `HouseAir.update` moves every room on to the clock. After a jump of the clock, a
   night in bed or a load it runs the hours between, at most 16 of them. Turned
   back, or on the first step, a room starts from where its fire would have
   brought it (`settle`).
2. `AirHere.update` finds what is round the player: a room's layers, or the
   weather's temperature with the night's cold and the lid over it.
3. The chimneys' smoke is told how it climbs (`liftSmoke`), then the player's body
   and what is drawn.

**The night in the valleys** (`coldPool`).

1. `nightStillness` grows through a clear, calm night and is gone an hour or so
   after sunrise. Cloud and wind keep it at 0. About one night in four passes 0.5.
2. `hollowAt` asks the land's height at eight points 140 m round. In a hollow it is up
   to 6 °C colder than on the flat, on a ridge up to 2 °C warmer.
3. From 20 to 600 m up the air is up to 3 °C warmer. Smoke stops under it and lies
   over the roofs.

**Warm air to ride** (`risingAir`). By day the sun warms the ground, and the air
over it goes up in columns. There is one under every white cloud. Under a blue sky
they stand closer together (`CloudWeather.columnOver`): over about a fifth of the
land in summer. Wet ground, snow, a low sun and the sea give little or none.
Between the columns the air sinks slowly. Inside a cloud it rises at 3 m/s, in a
storm up to 11.

## Measured

In the running game: the player's cottage on 21 January, −10.7 °C outside, the fire
burning.

| What              | Feet  | Face  | Under the roof |
| ----------------- | ----- | ----- | -------------- |
| Door shut         | 10 °C | 20 °C | 21 °C          |
| Door open for 1 s | 7 °C  | 16 °C | 21 °C          |
| Door open for 4 s | 2 °C  | 7 °C  | 20 °C          |
| Door open for 8 s | 0 °C  | 2 °C  | 19 °C          |

The room model alone, run in Node: the fire out for 2.5 minutes at −8 °C outside leaves
2 °C everywhere. A house at 18 °C with its door open to 30 °C has 21 °C at the feet and
25 °C at the face after 20 s: the hot air comes in at the top.

The whole step costs about 0.02 ms (RTX 4050 laptop, both maps, both engines).

## Rules that fail silently

- **Nothing here is saved.** The air is what the fire makes of the date's weather.
  A new source of warmth must be a function of the clock too, or a night slept
  leaves it behind.
- **Rooms are in the houses' order**, the same as `VillageFires.houseInside`.
- **The night's cold is not in the weather.** `nightAir` reaches the player, their
  breath and the smoke. Snow, frost and crops do not know of it: put it into
  `weatherTemperature` and every winter's snow changes.
- **`hollowAt` reads the height grid**, which grows the tiles it is asked for. Ask
  only near the player and near the ground, as `AirHere` does.
- **The three particle systems draw like the fire and the smoke** (the same blending),
  so they build no shader. Their size steps are metres, not a share of `minSize`.
  A new particle is drawn once before `carry` first colours it: keep `color1` clear.

## Who reaches what

The player: with doors (walk through), shutters and the fire (`E`), and on the
broom. The menu, through the clock and the held weather. Nothing else changes it.

## Start reading

`RoomAir.ts`, then `HouseAir.ts`, `AirHere.ts` and `src/game/feelTheAir.ts`.
The sources of the formulas are in the root `README.md`, "Warm and cold".
