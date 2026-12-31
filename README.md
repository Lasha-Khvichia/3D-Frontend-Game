# Game

Babylon.js 9 on Vite + TypeScript. React renders a DOM overlay above the canvas
and never touches the render loop.

## Controls

| Input                     | Action                                    |
| ------------------------- | ----------------------------------------- |
| Click the canvas          | Lock the mouse and look around            |
| `W` `A` `S` `D` or arrows | Walk                                      |
| Mouse                     | Turn the body, tilt the view              |
| `C`                       | Fly the camera round the world, and back  |
| `B`                       | Take off on your broom, and get off it    |
| `Alt` in flight           | Fly three times as fast                   |
| `Alt` + `Z`, or `X`       | Light the rocket, until `Alt` is let go   |
| `M`                       | Open or close the world map               |
| `E`                       | Work what is in front of you              |
| Left click                | Use, throw or eat what is in your hand    |
| `Esc`                     | Release the mouse, or close the world map |

## Pause and settings

**The game is paused whenever the browser does not have the mouse.** Escape
releases it in every browser and cannot be intercepted, so the key players press
anyway is the one that works. Resume, or a click anywhere on the world, takes it
back.

**The menu is a drawer with two levels.** It comes in from off screen left and
stands floor to ceiling against that edge, 430 px wide, which leaves the rest
of the screen as world you can click to resume. Behind it is a band wider than
the drawer, leaning 20 degrees; the drawer hides what runs past its sides, so
only the band's slanted ends show. Nothing readable leans except the four
names. The game's name, Ember Days, heads the drawer, tucked under the band's
slanted top, with "Paused" beneath it.

Level one is those names — **Gameplay, Graphics, World, Sound** — as big
buttons, and nothing else. Clicking one steps the four aside, then the section
arrives: its name rises to the top and straightens out of its lean, and the
rows follow it in 40 ms apart. Back is both a Back line and the name itself.

Resume and Reset are pinned at the foot and never scroll away. Only `transform`
and `opacity` move, so the browser never lays the page out again over a canvas
that is drawing every frame. The stats panel crosses to the other corner while
the menu is up, through `:has` in the stylesheet rather than React state, and
`prefers-reduced-motion` drops every journey.

The arrival is a transition thrown by an attribute set 20 ms after the section
mounts (`OpenSection`), not a keyframe. A keyframe starts when the element is
inserted, which is before the browser has drawn the state it should start from.

**The arrival could not be measured here.** In headless Chrome on SwiftShader
every animation begun after the first synthetic click sits `pending`, start
time `null`, for ever — a bare `div.animate()` as surely as these rules. The
structure below is measured; the movement has to be judged in a real browser.

**A browser that refuses the mouse says so in the menu.** The request can be
turned down — pointer lock blocked for the page in the browser's site settings,
or asked for too soon after Escape — and it used to be swallowed. The menu then
stayed up with nothing on screen to explain it, which reads as a game that will
not start at all. The reason the browser gave is now printed directly under the
title (`reportPause`, `PlayerInput.onPointerLockRefused`), above the fold, and
it clears the moment the mouse is granted.

Pausing freezes the simulation and keeps rendering, so the world stays on screen
behind the menu. The fixed-step accumulator is reset on pause, or the time spent
in the menu would replay as a burst of steps on resume.

**Paused, nothing moves and nothing sounds.** Four things run outside the step,
on every drawn frame, and each is stopped by hand:

| What                     | How it is held                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------- |
| Rain, snow and splashes  | `Precipitation` moves them by 0 seconds                                            |
| Fire and smoke particles | `ParticleFreeze` sets every particle system's `updateSpeed` to 0, and puts it back |
| Clouds                   | `CloudPass` stops tracing, or its moving ray offsets would keep them shimmering    |
| Sound                    | `SoundScape` fades out over 0.1 s, then suspends the `AudioContext`                |

Suspending the audio clock freezes what is already scheduled too — a crackle,
thunder on its way — so it carries on from the same moment on resume. The
clouds are traced again while paused for 30 frames after anything the menu
changes: the clock, the weather, the cloud quality, the window size or the
field of view. Anything new that runs on real time, or in a before-render
check, must stop the same way.

The fly camera (`C`) pauses the same way: it keeps the mouse to look with.

### The fly camera

`C` takes the view out of the player's eyes. The player stands still, and the
same keys fly a camera instead; `C` again puts the view back.

| Keys    | What the camera does                                    |
| ------- | ------------------------------------------------------- |
| W A S D | flies where it looks, up and down included              |
| Space   | up                                                      |
| Shift   | down                                                    |
| Wheel   | speed, 1.25 times a notch, 2 to 50 m/s; it starts at 10 |
| Mouse   | looks, with the player's own sensitivity and inversion  |

It passes through everything but the ground and stops 0.4 m above it. **It
never goes further than 150 m from the player**: the world is built round the
player, and past that stones and trees not yet built would show. A line of
its keys sits at the bottom of the screen while it is out (`FlyHint`). What is
in the player's hands and the aiming mark are drawn over the whole world, so
the fly camera leaves them out (`EYES_ONLY_LAYER`).

The first press of `C` in a session used to freeze the game. The eyes draw
into the god rays' texture while the sun is near the view, and the fly camera
straight to the screen; on WebGPU every material needs a pipeline for each.
One frame drawn through the fly camera once the world is ready builds them
behind the menu. Measured with the shader cache off:

| First press of `C` | Before               | After          |
| ------------------ | -------------------- | -------------- |
| Facing the sun     | 23 pipelines, 1.1 s  | 2, worst 24 ms |
| Facing away        | 12 pipelines, 1.05 s | 0, worst 14 ms |
| Every later press  | 0, worst 11 ms       | 0, worst 10 ms |

| Setting              | Effect                                                                       |
| -------------------- | ---------------------------------------------------------------------------- |
| Field of view        | 55 to 100 degrees, vertical                                                  |
| Mouse sensitivity    | 0.25x to 3x                                                                  |
| Head bob             | 0 to 100 percent of the bounce                                               |
| Main volume          | 0 to 100 percent, 70 by default: every sound together                        |
| Weather              | a share of the main volume, as are the next six: rain, wind and thunder      |
| Footsteps            | steps, jumps, landings, and pushing through deep snow                        |
| Sea and water        | waves on the beach, splashes, swimming, the murmur under water               |
| Animals              | birds, crickets and boars                                                    |
| Doors and fire       | doors, shutters, their locks, creaking timbers and hearths                   |
| Tools and sword      | the sword, the hoe, and the shovel with its snow                             |
| Menu clicks          | the click of every button in the menus                                       |
| Invert vertical look | flips the mouse                                                              |
| Date                 | jump to any day of the year; the hour stays                                  |
| Weather (World)      | for testing: Auto, or hold any kind of weather; a held kind is saved         |
| Time of day          | jump the clock, or freeze it                                                 |
| Travel speed         | 1x to 8x walking and running                                                 |
| Render distance      | 300 m to 1200 m: where the fog closes in, and past which nothing is built    |
| Quality              | low / medium / high, sets the six below                                      |
| Render resolution    | 50 to 100 percent. **50% draws a quarter of the pixels**                     |
| Auto resolution      | on: drops to as low as 70% of that while frames run slower than 60 a second  |
| Sun rays and glare   | the most expensive thing on screen                                           |
| Shadows              | off / low / high / far: far reaches 150 m, softer, at about twice the cost   |
| Clouds               | off / low / high: real 3D clouds, traced at a quarter or half resolution     |
| Ground detail        | off / low / high: photographed earth, grass, sand and rock, then their bumps |
| Model detail         | low / medium / high: how near each Blender model swaps to a coarser version  |
| Fast drawing         | on: reuses drawing commands, WebGPU only. The same picture                   |
| Skip unseen shadows  | on: leaves out of the shadow map what cannot reach it. The same picture      |
| Steady frames        | off: on fast screens, frames an even time apart, never under 60 a second     |
| Simpler far houses   | off: shutters and beams only within 60 m, not 150 m                          |
| Thinner grass        | off: fewer and wider blades                                                  |
| Slower mini-map      | off: the 3D mini-map redrawn 8 times a second, not 20                        |
| Mini-map             | 3D, or 2D: a piece of the map `M` opens                                      |

Settings persist in `localStorage` and are merged onto the defaults on load, so
a save from an older build still works. A graphics value newer than the save is
taken from the save's preset, not the defaults, so a player on Low never wakes
up with a High setting. Changing any graphics value by hand drops the preset
to "custom".

The store is one-way: the menu writes, the game reads, nothing writes back.

## Commands

| Command               | What it does                                  |
| --------------------- | --------------------------------------------- |
| `npm run dev`         | Dev server on http://localhost:5173           |
| `npm run build`       | Type check, save check, then build to `dist/` |
| `npm run check:saves` | Load every save example; refuse damaged ones  |
| `npm run typecheck`   | Type check only                               |
| `npm run preview`     | Serve the production build                    |
| `npm run format`      | Prettier                                      |

## Rules that are easy to break

**Import Babylon by deep path, never from the package root.**

```ts
import { Scene } from "@babylonjs/core/scene"; // 700KB bundle
import { Scene } from "@babylonjs/core"; // 2.3MB+ bundle
```

**React and the render loop talk only through `src/ui/bridge.ts`.**
Anything else restarts the render loop on a state change.

**Game logic runs in `setSimulationStep`, at a fixed 60 steps per second.**
Never tie logic to frame rate.

## Day and night

The sky colour and the key light are driven by an in-game clock. **A full day
takes 20 real minutes**, so a season is about 30 hours of play and a year about 122. The game opens at 10:00 on 1 March, Year 1.

```ts
const dayNight = new DayNightCycle(scene, {
  startHours: 59 * 24 + 10, // hours since midnight on 1 January, Year 1
  realSecondsPerGameDay: 1200, // longer = slower cycle
});

dayNight.setTimeOfDay(22); // jump straight to night, same date
dayNight.setDayOfYear(354); // 21 December, same hour
dayNight.currentHour; // read it back
```

The cycle holds the clock and moves two things with it: `dayNight.sunAndMoon`,
the bodies with their lights and the shadows they cast, and `dayNight.light`
(`SceneLighting`), the sky's colours, the air and the flat fill, with the
weather and any lightning in them.

Colours live in `src/world/timeOfDayKeyframes.ts`, keyed by **how high the sun
stands**, not by the hour. The clock no longer says where the sun is — a winter
sunset comes at 17:17 and a summer one at 20:41 — and each must look like a
sunset. So a winter noon, with the sun 22 degrees up, gets the paler sky and
weaker light of a summer mid-morning.

There are two tables, morning and evening, because the same height reads a
little differently either side of noon: dawn cool and clear, the evening
golden. The sky slides from one to the other across the day, half and half at
noon, where the two agree. Edit the tables to change how day or night looks;
nothing else needs to change. Sampled at every game minute of a year, the sky
never changes by more than 0.006 in one minute, so there is no seam at noon,
at midnight, or between days.

**The sky dome is painted in the simulation step, which does not run while the
game is paused.** Anything that moves the clock from the menu must call
`sky.repaint()`, or the sun moves and the sky's colours stay behind until
the player resumes. `SettingsBinder` does this for the Date and Time sliders.

## Calendar and seasons

The calendar is the real one: January to December, their real lengths, 365
days, **no leap years**. The year turns over on 1 January. Seasons are whole
months, the way weather services count them:

| Season | Months                | Days |
| ------ | --------------------- | ---- |
| Spring | March to May          | 92   |
| Summer | June to August        | 92   |
| Autumn | September to November | 91   |
| Winter | December to February  | 90   |

Everything runs off one number: the hours since midnight at the start of
1 January, Year 1 (`src/world/calendar/calendar.ts`). The date, the season,
the sun's path, the moon's phase and the stars are all worked out from it, so
none of them can drift apart.

The stats panel shows the season with a coloured dot, the date, the time and
the air temperature at the player's face, on the floor of a cold room, and what it feels
like. The menu's **Date** slider jumps
to any day and keeps the hour.

### Climate

`src/world/calendar/climate.ts` gives the air temperature an ordinary day
brings, before any weather. It is modelled on an inland climate with four
strong seasons, like Kyiv's:

|                         |                                                   |
| ----------------------- | ------------------------------------------------- |
| Warmest month, July     | 20 °C on average, 25 °C on the hottest afternoons |
| Coldest month, January  | −4 °C on average, −6.5 °C on the coldest dawns    |
| Coldest hour of the day | sunrise                                           |
| Warmest hour of the day | 15:30, two and a half hours after the sun's peak  |
| Height                  | 6.5 °C colder for every kilometre up              |

The warmest weeks come a month after midsummer, around 23 July, and the
coldest around 22 January: land takes that long to catch up with the sun. The
dawn-to-afternoon rise is 10 °C in summer and 5 °C in winter. The weather
pushes it up and down from here (see [Weather](#weather)). The sea and the rivers follow
a month behind the air and less far: 5 °C in February, 19 °C in August
(`waterTemperature`). Under ice it is at freezing.

### Warm and cold

Air is a thing here, not one number. **Warm air goes up and cold air sinks**, in a room,
in a valley and over a field. The guide with every rule is `src/world/warmth/README.md`;
what it does to the player is in `src/player/warmth/README.md`.

| Where          | What happens                                                          |
| -------------- | --------------------------------------------------------------------- |
| A room         | warm under the roof, cold on the floor, the line between them moves   |
| An open door   | cold comes in at the bottom while warm goes out at the top, with mist |
| A chimney      | draws room air out, so a little cold always comes in at the floor     |
| A clear night  | cold air runs down into the hollows and warmer air lies over it       |
| Smoke          | climbs quicker in the cold, and lies over the roofs on a still night  |
| A summer day   | columns of warm air over the land lift the broom at up to 4 m/s       |
| Inside a cloud | the air rises at 3 m/s, in a storm at up to 11                        |
| The player     | wind, wet, sun, fire, running and water: chilly, cold, then freezing  |

The physics is from measured work, made simple enough to run every step:

- two layers of air in a room and the plume over a fire: Linden, Lane-Serff and Smeed, 1990
  ([the flow it takes along](https://arxiv.org/pdf/2104.03363v1.pdf));
- air through an open door or window by wind and warmth
  ([single-sided ventilation](https://vbn.aau.dk/ws/files/13402435/Single-sided_Natural_Ventilation_Driven_by_a_Combination_of_Wind_Pressure_and_Temperature_));
- how little of an open fire's heat stays in the room
  ([Rumford](https://rumford.com/green/efficiency.html));
- rising columns over warm ground: Allen, 2006
  ([NASA](https://ntrs.nasa.gov/api/citations/20050041655/downloads/20050041655.pdf));
- cold air pools
  ([a valley measured](https://www.weather.gov/media/abq/LocalStudies/ABQthermalinversions2008.pdf));
- wind chill ([the index of 2001](https://www.weather.gov/media/owlie/wind-chill-brochure.pdf)).

The numbers inside the formula for doors (de Gids and Phaff, 1982) and inside the wind-chill
index were written from memory and not checked against a source. What came out of
them is in the guide's table.

It costs about 0.02 ms a step. The dust, the mist and the breath built no shader when
they were first seen, on WebGPU and WebGL2.

## Weather

The weather is **worked out afresh every step from the date and hour**, never
stored (`src/world/weather/`). The same moment always has the same weather:
that is what will let a forecast be read ahead, and a saved game come back to
the sky it left. Every random draw is a hash of one world seed and where in
time it is (`weatherNoise.ts`).

### How a day is decided

`dayPlans.ts` is a weather generator of the kind climatologists use
(Richardson's WGEN), fed Kyiv's records for 1991–2020, the climate the
temperatures already follow:

- **Wet or dry** is a Markov chain. A wet day follows a wet day 60% of the time,
  and the chance after a dry day is worked back from each month's share of wet
  days, so rain comes in spells and the year's count still comes out right.
- **Bright or grey.** Cloud is mostly one or the other. Dry days are bright
  often enough that each month's sunshine comes out as Kyiv's.
- **Rain spells**, one or two on a wet day. Summer's are afternoon showers,
  sometimes a thunderstorm; the rest of the year's are long, grey and steady.
- **Fog mornings**, lifting by mid-morning, or in winter lasting all day; and
  **mist mornings** after clear, calm nights.
- **Purple days**: 8 or 9 a year, four in five in spring or summer, never two
  running, and never the game's opening day.

Measured over ten simulated years. The thunderstorm count is a target, not a
Kyiv figure: no count for Kyiv turned up.

|                                  | Game           | Kyiv            |
| -------------------------------- | -------------- | --------------- |
| Wet days a year                  | 158            | 164             |
| Days with snow falling           | 62             | about 61        |
| Thunderstorm days                | 25             | no figure found |
| Sunny share, January and July    | 13% and 67%    | 15% and 60%     |
| Mean temperature, January / July | −3.8 / 19.5 °C | −3.5 / 20.5 °C  |

### What each kind does

| Kind         | Cover | Darkness | Visibility | Falling | Adds to the wind  |
| ------------ | ----- | -------- | ---------- | ------- | ----------------- |
| Clear        | 4%    | —        | —          | —       | —                 |
| Fair         | 32%   | —        | —          | —       | —                 |
| Cloudy       | 58%   | 0.05     | —          | —       | —                 |
| Overcast     | 90%   | 0.2      | 2.5 km     | —       | —                 |
| Fog          | 85%   | 0.1      | 140 m      | —       | −6 m/s: still air |
| Drizzle      | 94%   | 0.3      | 1.6 km     | 0.15    | —                 |
| Rain         | 96%   | 0.45     | 900 m      | 0.5     | —                 |
| Downpour     | 98%   | 0.65     | 350 m      | 1       | +2 m/s            |
| Thunderstorm | 100%  | 0.9      | 500 m      | 0.85    | +9 m/s, gusting   |
| Purple       | 45%   | —        | —          | —       | —                 |

What falls is decided by the temperature where the player stands: snow below
0.5 °C, sleet up to 2.5 °C, rain above, and hail from one summer storm in five.
The stats panel names it — "Light snow", "Blizzard" for heavy snow in a wind of
10 m/s or more, "Thundersnow", "Hailstorm". Falling snow hides far more than
rain: 300 m in heavy snow, 120 m in a blizzard.

**Wind keeps its own spells, whatever falls** (`weatherWind.ts`): calm, breezy
or windy, a new spell about every 6 game hours, squared so calm is common and
gales rare. A kind only adds to it — a storm brings 9 m/s more and gusts of
35% either way every couple of seconds; fog stills the air. Rain on a still
day falls straight down. The heading swings slowly either side of the
westerly. Over a year of weather:

|                                | Calm, under 2 m/s | Breezy | Windy, over 6 m/s |
| ------------------------------ | ----------------- | ------ | ----------------- |
| All hours                      | 42%               | 41%    | 18%               |
| While rain falls               | 30%               | 47%    | 23%               |
| While snow falls               | 37%               | 44%    | 19%               |
| Thunderstorms (68% over 8 m/s) | 0%                | 8%     | 92%               |

The look eases across four hour marks with a cubic B-spline, so nothing
changes at once: a clear sky takes about two real minutes to cloud over.

**Clouds gather before the rain** (`skyLead.ts`). Cover and darkness are the
heavier of now and three game hours on, so a storm's black cloud builds up
first, and clears only once the rain has stopped. In 157 of the year's 164
rain spells the sky is at 80% of the rain's darkness an hour — 50 real
seconds — before the first drop. Two hours of lead was tried first: the sky
went dark only as the drops began.

The weather also sets the temperature: warm and cold spells lasting days,
five degrees either side in winter and three in summer — a winter spell above
freezing is a thaw — while cloud flattens the day's rise to 40% of a clear
day's and rain cools warm air by up to 2 °C.

### What it changes

- **The clouds**: their cover, and the wind that carries them.
- **The sky**: greyed by cloud; darkened in a storm — dark grey air, black
  clouds, weaker light; tinted on a purple day, keeping each colour's
  brightness so a purple night is still night; and, in thick fog, flattened
  to the fog's colour with the clouds faded out, because past a few hundred
  metres there is no sky to see. Rain hides the far land but not the cloud
  base overhead, so in rain and storms the clouds keep their shape.
- **The fog**: visibility pulls the haze in. The render distance still decides
  what is built, so a lifting fog shows a finished world.
- **Ground mist**, below.
- **Rain, sleet, hail and snow** falling round the player, below.
- **Wet ground and puddles**, which follow the rain of the last day, below.
- **Snow** lying on the ground, roofs and stones, which builds and melts with the weather, below.
- **Wind** in the trees (strength and direction),
  the grass and the chimney smoke — all the same way as the clouds.
- **Lightning and thunder** in a storm, below, and **every sound**: see Sound.

The menu's **Weather** slider holds any kind, for testing; the stats panel
shows the weather and the air temperature.

### Ground mist is height fog

Babylon's fog knows only distance. Mist made of it turned the whole mountain
into a flat grey cut-out under a clear dawn sky. `HeightMistPlugin` is the
standard exponential height fog instead, on every standard material: dense at
the lowland floor, thinning to a third every 15 m up, integrated along each
line of sight (Íñigo Quílez's closed form). In a valley the fields go white at
about 250 m and the peaks stand clear; from a hill you look down on a sea of
mist. It is mixed in before Babylon's own fog, so the two work together.

**It finds Babylon's fog line by its exact text** —
`float fog=CalcFogFactor();` in GLSL, `var fog: f32=CalcFogFactor();` in WGSL —
replacing it through a plugin key starting with `!`, which Babylon applies as a
regular expression after its includes are expanded. If a Babylon update
rewrites that line, the mist silently stops: the shader still compiles and
nothing matches.

### Rain, sleet, hail and snow

Everything that falls is drawn round the player in at most three draw calls
(`src/world/weather/precipitation/`): streaks for rain, sleet and hail, flakes
for snow and sleet's icy half, and rings where rain lands. Each is one mesh of
small quads that never changes. The vertex shader places every drop from its
own random numbers and how far the fall and the wind have carried it, and wraps
it into a box round the eye, so the rain never runs out and nothing is sent to
the GPU however hard it rains. Drops move on real seconds, like the clouds,
and hold still while the game is paused.

| Falls as | Speed        | Looks like                                  | Wind carries it          |
| -------- | ------------ | ------------------------------------------- | ------------------------ |
| Rain     | 7 to 10 m/s  | streaks 5 to 9 mm wide and 30 to 45 cm long | all, leaning 45° at most |
| Sleet    | 4 and 2 m/s  | thin streaks and small flakes together      | 80% and 70%              |
| Hail     | 11 m/s       | short white streaks 2 cm wide               | 60%, leaning 31° at most |
| Snow     | 1 to 1.3 m/s | flakes 3 to 5 cm, swaying 20 cm either side | 70%, leaning 60° at most |

**Rain falls fast even as drizzle.** At 3.5 m/s drizzle came down as short,
slow dashes drifting in the wind, and read as snow. Every drop also falls at
one of five paces, a quarter slower to a quarter faster, so rain is not one
sheet moving as a block; the fall wraps over eight boxes, so every pace lands
on a whole box and no drop jumps. The wind carries drops but never leans them
past their limit, and on a calm day they fall straight down.

The weather's rate, 0 to 1, sets how many of the 16,000 streaks or 24,000
flakes are shown and how heavy they are. Water takes the sky's colour, a
little brighter, and a little of the sun's; ice is white, as bright as the
daylight. At night rain all but vanishes, as it does.

Nothing is drawn thinner than a pixel and a half. A centimetre-wide streak ten
metres off broke into dashes or vanished; it is widened instead and made
fainter by the same share, so distant rain reads as a grey veil. Drops within a
metre of the eye fade out: one passing the lens lay across half the screen as
a bright bar.

**Rain stays out of houses.** `Shelter` holds every roof as the exact gable
`createGableRoof` builds, overhangs included. The eight nearest the player go
to the shaders every step (`NearRoofs`), and a drop is hidden once its lowest
point is under one. Measured over every spot in every settlement, no more than
six roofs ever reach into the rain round the player. The ground, rivers and
sea come from a 64 m map of heights round the player (`CatchMap`): 16-bit
heights in two 8-bit channels, which every GPU can read in a vertex shader,
rebuilt on the CPU after twelve metres of walking. The open sea is the
exception: see "Rings, wakes and splashes".

Roofs were in that map first. At half a metre a texel a 37-degree roof is up to
19 cm out, and it showed: splash rings on the ceiling of the room below, and
drops falling through into it. A headless check now compares the shaders' roof
test with the exact roof at 20 million points round every house: all match.

**Splashes**: 600 rings within 9 m of the player, each lasting 0.35 s, none in
snow. A ring is laid on the slope it lands on: a level ring on a roof dipped
11 cm into it on its uphill side. Where the surface either side disagrees — a
ridge, an eave, a roof's edge — the ring is not shown, rather than hang in the
air. In grass they are mostly hidden, as real ones are.

**A splash stays where it landed.** Each one belongs to a 1.8 m square of
ground fixed in the world — six to a square, ten squares either way round the
player's own — and where and when it lands is a hash of its square, which of
the six it is, and the moment. Placed at a random offset from the player
instead, every ring slid along the ground with anyone walking: 1.5 m in its
0.35 s at walking pace. A quad draws the splash of the square at its offset
from the player's square, so as the player moves, a running ring is handed to
another quad and does not move.

**Anything under a roof is dry.** Wind-driven rain does not reach under an eave
or in at a door. `Shelter.covers` answers "is this point under cover", for the
wet and the cold later.

Costs: the map takes 1.1 ms to rebuild (1.8 ms at worst) once every twelve
metres walked, and picking the nearest roofs 0.6 µs a step. Rain is 64,000
vertices and snow 96,000, each testing eight roofs; nothing is drawn while
nothing falls.

### Wet ground and puddles

What the rain leaves behind (`src/world/weather/wet/`). The ground and the
grass darken and turn glossy, water stands in puddles on the flat, and the
rain still falling rings them. Under a roof the ground stays dry.

**How wet the ground is, is a function of time, like the weather itself.** It
is the last day of weather replayed — rain soaking in, sun and wind carrying
it off — and nothing is kept between steps that the date cannot rebuild. So a
moment always looks the same, and jumping the clock from the menu gives the
same wet ground as walking there. Measured: no difference at all over five
days of comparisons. Walking forward, only the newest quarter-hour is worked
out; the whole day is replayed only when the clock jumps, which costs 0.2 ms.

|               |                                                                                 |
| ------------- | ------------------------------------------------------------------------------- |
| Soaks         | 0.4 hours of the heaviest rain, from dry to soaked                              |
| Dries         | about 4 hours in sun and no wind; a still, overcast night is three times slower |
| Puddles fill  | 1.6 hours of that rain, and only once the ground can take no more               |
| Puddles drain | 7 hours, so they are the last water to go                                       |
| Frozen        | below 0.5 °C it falls as snow and does not soak in; below 0 nothing dries       |

Over a year the ground is damp a quarter of the time, with puddles worth
seeing on 15% of it.

**Where it shows.** The darkening is everywhere the grass and the ground are.
Puddles need flat, open ground you can see: beaches, riverbanks, the bare
upland, and tilled fields when farming arrives. In the meadow the grass hides
most of them, which is also what real grass does.

The shader is a material plugin (`WetGroundPlugin`), **attached by hand where
the ground and the grass materials are made**, not registered for every
standard material: only those two show it, and matching by material name would
break silently the day one is renamed. The ground alone carries the puddles,
the ripples and the roofs — the four nearest, the same shapes the rain is kept
off by, so the floor inside a house stays exactly as dry as it was before the
rain (checked pixel for pixel).

Puddles are a noise field over world coordinates, cut at a level that rises
with the standing water, and only where the surface faces up. **They fade out
between 25 and 70 m**: further off, a 3 m hollow seen at a grazing angle is
finer than a pixel, each one mirrored the bright sky, and the far ground
shimmered with broken white stripes. The wet sheen stays out there; only the
puddles go. Their rings are
one ripple at a time in each 0.6 m cell, each starting at its own moment in
its own place — a ring in every cell at once, all the same size, read as
corrugated metal. The whole effect sits behind one test on a uniform, so dry
weather costs a branch and nothing else.

### Snow

**How deep the snow lies is worked out from the weather, like everything else
here.** Every hour since the ground was last bare, snow falls where it is below
freezing and melts where it is above, at sixteen heights from the sea to 300 m
(`snowDepth.ts`). Nothing is stored: the same date always has the same snow,
walked to or jumped to — measured exactly equal through a whole winter.

The replay starts on **1 September**, when no snow lies below the permanent
caps in any year of this climate. A fixed window of so many days did not work:
through a hard winter the snow never melts away, so what fell before the
window still counted, and walking to a date gave a different depth from
jumping to it. A whole snow year replays in about 40 ms, and only when the
clock jumps; walking forward costs 5 µs a step.

**Fresh snow is deep, settled snow is thin.** An ordinary snowfall lays 1.3 cm
an hour, a heavy one 2.6 cm. It stays loose while more falls on it, then settles
over days into a seventh of its depth: slower in a hard frost, sooner when it is wet.
A calm week brings a storm's snow back down.

**Snow grows for as long as it falls.** There is no most. It once stopped at 2.6 m,
because every hour the pack settled by as much as fell. Now settling takes at
most half of what falls in that hour. A game hour is 50 real seconds, so the growth
can be seen, and the stats panel shows it:

| Held in the menu    | A game hour | A real second | 1 day  | 7 days | 30 days | 60 days |
| ------------------- | ----------- | ------------- | ------ | ------ | ------- | ------- |
| Drizzle, light snow | 0.39 cm     | 0.08 mm       | 0.09 m | 0.54 m | 1.40 m  | 2.14 m  |
| Rain, ordinary snow | 1.30 cm     | 0.26 mm       | 0.30 m | 1.81 m | 4.88 m  | 8.82 m  |
| Downpour, the most  | 2.60 cm     | 0.52 mm       | 0.61 m | 3.63 m | 10.10 m | 18.57 m |

Held from 6 December, at sea level. A thaw in between takes some of it away. The ridge
of a cottage is 4.3 m up, so a month of ordinary snow buries it. The hours a
weather was held for are kept in the save (`HeldWeather`), because the snow is
replayed from them.

Measured at sea level at noon over twelve winters that nobody touched:

| Real winters              | Median | Range       |
| ------------------------- | ------ | ----------- |
| Deepest of the winter     | 56 cm  | 34 to 75 cm |
| Days with more than 1 cm  | 114    | 98 to 129   |
| Days with more than 30 cm | 41     | 4 to 83     |

**The two biggest ranges keep a cap all year**: 50 cm above 95 m on the 270 m
massif north of the island and the 180 m range to the south, and on the
Crescent the Spine, up to 311 m, as seven circles along its ridge. The eastern
hill, 150 m, keeps none — a deliberate choice, and it gives the east its own
look.

**What it covers.** The ground, and the upward faces of roofs, sills, stones
and bridge timber (`snowSurface` on each material). The ground keeps half its
snow on a steep face — from the valley a mountain is almost all steep face —
but everything else holds it only where it looks at the sky, so walls keep
their colour. Snow lies only on the side of a roof that faces up: a roof is
one sheet drawn from both sides, and its ceiling carries the same upward
normal. Under a roof the ground stays bare, by the same roofs the rain is kept
off by, and a dry strip shows under the eaves.

**Roofs carry as much as the ground.** Paint alone left a flat white roof beside a metre
of snow. Now a roof has a sheet of snow of its own (`snow/roofs/`), as deep as the
ground's and with rounded edges, one mesh for each settlement.

**Grass is buried.** Snow presses long grass down as well as covering it, so
about 16 cm hides a 46 cm blade. All blades share one mesh, so the depth where
the player stands shortens every blade at once. Where snow lies the wet ground
gives way: rain does not pool on snow.

**Snow has height** (`snow/deep/`). Within 25 m of the player it is a sheet of
its own, standing on the ground: five rings of corners, 2.5 cm apart by the feet
and 40 cm at the rim, lifted in the vertex shader. Beyond, the terrain itself is
raised by the same depth, and the two meet at 25 m. It costs no measurable frame
time: walking through 35 cm, 10.1 ms a frame against 9.9 ms before, RTX 4050
Laptop at 1080p.

**What is done to it is stored**, because no date can work out where somebody
walked. `PressedSnow` keeps blocks of 1.6 m, 2.5 cm a texel, only where something
changed: how much snow is **gone** from each texel and how much is **piled** on
it. Only changed blocks go to the graphics card, 16 KB each.

- **A boot print** sinks in over a fifth of a second, under the sound of the
  step: heel, sole, a rim pushed up round it, and crumbs kicked ahead.
- **Past 40 cm over the feet the body ploughs a trench**, with broken edges, snow shouldered
  onto both sides and the boot prints in its floor. It stays, and the way back is
  quick.
- **Holes are lit through the snow**: their shaded side is blue, not black.
- **They fill in** at 2 mm a game hour in still air, 8 mm more in a strong wind and
  up to 16 mm more while snow falls. A heap settles by 3 mm an hour, and faster in
  a thaw.

**Snow comes into the houses** (`snow/indoors/`). Boots that walked through snow
leave prints on the floor, bar by bar, for about 15 steps. Snow blows in as a door
opens, and drifts in while it stands open in falling snow. By a burning fire a
piece lies for 15 s, and 2.2 s longer for each metre away, then melts. With the
fire out it lies for minutes. It is one mesh of at most 1,600 pieces: at 1,600 it
costs 0.05 ms a step and no measurable frame time (16.7 ms a frame with it and
without it, WebGPU, RTX 4050 Laptop). It is not saved. A shovelful can be thrown down
indoors too: it lies as a heap, and melts by the warmth of the room (`HeapMelt`). Three
heaps by a burning fire lost half in 6 seconds and were gone after a night.

**The snow shovel** is in slot 3. Left click digs where you look, up to 1.6 m
away; the snow stays on the blade; the next click throws it. A shovelful is a real
volume, 40 litres: the cut goes down until the blade is full, and what was taken
is what lands, heaped no steeper than loose snow stands. A full blade leaves 72%
of the walking speed, working 45%. In 2 m of snow, a metre of path 60 cm wide is
about 30 shovelfuls of 1.6 s. Put the shovel away full, and the load falls at your
feet.

One trap: **the heap's list of heights was one row too short.** The missing
entries read as "not a number", every comparison with that is false, and half of
all heaps grew into a spiked block two metres high, with no error. The list is
sized from the heap's reach.

**Snow on trees** is a dusting. Leaves hang every way, so the rule that puts
snow only on faces looking at the sky gave the canopy none at all — measured:
with 50 cm forced, the ground, roofs and trunks changed and the canopy did not
change by one colour step. Foliage takes up to 45% snow on any side not turned
to the ground. Branches keep the sky-facing rule. Whichever side of a sheet is
drawn, the side that faces the sky is what counts: a roof's ceiling and a
leaf's underside carry the same normal as their tops, so the test flips the
normal for a back face rather than refusing back faces outright.

**Wind drifts** pile the lowland snow in ridges across the westerly and scour
it thin between them, from 40% to 160% of the depth. At full cover this does
not show; in thin snow, early and late in the season, it shows as patches of
bare ground and streaks on the slopes. Drifts are drawn only, and only on the far
ground: the standing snow, walking and prints use the undrifted depth.

### Ice, and walking in winter

**Rivers and the sea freeze in winter, carry whoever walks on them, and thaw slowly
in spring.** Ice grows with the square root of the frost it has had — Stefan's law, the
standard rule for ice, with a slower rate than still water because rivers and the sea
move. A degree over freezing takes 6 mm a day away, and rain takes more. It is
replayed with the snow, so it too is a function of the date.

The sea is worked out at four depths. Its water has to cool to −1.5 °C before any ice
forms, and the more water there is the longer that takes: about 5 days at the beach,
30 over the deep floor. So the beach freezes first and the open sea weeks later.

| Twelve winters, median (range) | River at sea level | Sea at the beach | Deep sea         |
| ------------------------------ | ------------------ | ---------------- | ---------------- |
| Carries a person from          | 25 December        | 5 January        | after the beach  |
| Carries until about            | 27 March           | 24 March         | before the beach |
| Days it carries                | 96 (74 to 115)     | 75 (43 to 93)    | 39 (21 to 67)    |
| Thickest                       | 28 cm (25 to 32)   | 21 cm (19 to 25) | 16 cm (12 to 20) |

From 10 cm it carries a person. The player walks on `WinterGround`, not on the terrain:
a wrapper that answers the terrain's own questions, except that water frozen thick
enough is ground at its surface — no wading, no swimming, and it lies level. Thinner
than that it lets go of whoever stands on it, and says so. A swimmer can climb onto
the edge of ice that holds.

`IcePlugin` draws it on both waters, from the same numbers the footing reads, so the
ice you see is the ice that holds you. First a skin, then plates with water between
them, then a closed sheet that takes snow; and the same way back in spring. The waves
die under it, and the beach goes quiet.

Bare ice has a look of its own (`ice/bareIceShaders.ts`). It once looked like paving:
one flat grey, wide dark joints and no reflection. Real ice is dark where it is clear,
because the water under it is, and pale where air froze into it; its cracks are thin,
white and go down into it; and at a low angle it mirrors the sky. The cracks are the
edges of the plates it grew from, bent by noise so that none runs straight.

**Snow carries you, by your weight.** The feet do not go down to the ground. Loose snow
is pressed under a boot until it is dense enough to carry, and firm old snow is a crust
that carries when frozen and breaks in a thaw (`snow/deep/snowBearing.ts`). Nobody sinks
further than to the knees, or the thighs under a load, so **even ten metres of
snow can be walked on**. The body weighs 75 kg, the first kit makes it 95 kg, and
148 kg is a bag with 264 turnips.

| What lies there     | 75 kg: sinks, speed | 95 kg      | 148 kg     | 95 kg and freezing |
| ------------------- | ------------------- | ---------- | ---------- | ------------------ |
| 10 cm fresh         | 9 cm, 94%           | 9 cm, 92%  | 9 cm, 87%  | 64%                |
| 30 cm fresh         | 27 cm, 57%          | 27 cm, 49% | 27 cm, 36% | 24%                |
| 1 m or more, fresh  | 36 cm, 40%          | 39 cm, 28% | 49 cm, 8%  | 10%                |
| 20 cm old, at −5 °C | 1 cm, 100%          | 1 cm, 100% | 1 cm, 100% | 75%                |
| 20 cm old, thawing  | 10 cm, 91%          | 10 cm, 89% | 10 cm, 83% | 61%                |

A freezing player with 148 kg in deep fresh snow stops altogether, and is told why. So is
anybody at a wall of snow much higher than they are standing: they can tread
their way up 90 cm, more slowly up 1.2 m, hardly up 1.6 m, and not up 3 m. Digging, or the broom, always helps.
Over seven winters nobody touched, with the first kit: 9 to 13 cm deep in the middle hour, at 83 to
91% of normal speed, and never stopped.

Measured with the real player controller, with the first kit:

|                                      | Result                       |
| ------------------------------------ | ---------------------------- |
| Bare ground, walking                 | 4.50 m/s                     |
| On top of 3.6 m and of 10 m of snow  | 1.24 to 1.64 m/s, sprint 2.2 |
| A fall of 14 m on bare ground        | 15 health                    |
| The same into 60 cm, or 3 m, of snow | nothing                      |
| A jump from bare ground, in 60 cm    | 1.06 m, 0.73 m               |

**What it is built on.** Walking with the feet 10, 20, 30 and 40 cm deep costs 2.3, 3.3,
9 and 13 times a cleared road (Heinonen and others, 1959). At 35 cm
[everybody tested gave up in the end](https://www.semanticscholar.org/paper/Metabolic-energy-expenditure-and-terrain-for-on-Pandolf-Haisman/d390478b0791c2fe97a81203db732516fdab632d).
How deep a load presses new snow is its depth times (1 − its density / 500)
([Shapiro and others, 1997](https://www.inscc.utah.edu/~campbell/snowdynamics/reading/Shapiro.pdf)).
A person's shoe was measured at
[30.5 kPa](https://www.mub.eps.manchester.ac.uk/wp-content/uploads/sites/86/2021/10/Walking-Difficulties-in-Snow-Stress-Distribution.pdf).
What a crust bears in kPa, the depth nobody sinks past, and the speeds are this game's own
estimates: no source gave them.

Three traps, all silent:

- **A one-channel raw texture (`CreateRTexture`) sampled black**, with no
  error anywhere. The print map is RGBA, and the spare room holds depth.
- **WGSL will not let `textureSample` be called inside a branch.** The snow
  reads its map with `textureSampleLevel`. WebGL never complained.
- **Whitening `baseColor` does nothing to a house.** A standard material
  multiplies `diffuseColor` in afterwards: the ground's colour is in its
  vertices, so it went white, while every roof went white and then brown
  again. The snow whitens `diffuseColor` too.

### Lightning and thunder

**Every real second of a storm has a chance of a strike**
(`src/world/weather/storm/`): 12% in a thunderstorm, 0.8% in a downpour.
Whether a second strikes, when inside it, how far, in which direction and in
which shape all come from a hash of that second, so like the weather they are
a function of the date. Distances run from 300 m to 4 km — the storm is
overhead — spread by area, so every flash is followed by thunder within 12 s.
Strikes out to 9 km were tried first: most of their thunder came 20 s later,
too quiet and too low to hear over the rain, and seemed not to come at all.

Measured over 10,000 seconds of a held thunderstorm, and over a year of real
weather:

|                                      |                                                   |
| ------------------------------------ | ------------------------------------------------- |
| Strikes, held thunderstorm           | 5.87 a game hour: one every 8.5 s                 |
| Longest wait between two             | 59 s                                              |
| Half of all strikes are further than | 2.9 km, heard 8.5 s after the flash               |
| Near enough to draw a bolt (6 km)    | all                                               |
| Near enough to crack (1.5 km)        | 10%, and a house creaks after it                  |
| A year of real weather               | 38 storm hours: 217 strikes, 47 more in downpours |
| Worked out forwards and backwards    | identical                                         |

**A flash lights the sky and the flat fill, never the sun or the moon.** Their
lights cast shadows, and a flash from the sun's direction would throw a
daylight shadow across a black storm. `SceneLighting` pulls the horizon and
the zenith toward a pale blue-white and adds up to 1.6 to the fill light,
less the further off the strike is. A real flash is not one pulse, so neither
is this one: full for 0.07 s, down to a quarter, a second stroke at 80%, and
dark again 0.5 s after it began. The bolt shows for the first 0.22 s.

**A bolt is a flat ribbon that turns to face you**, one of four jagged shapes
with a fork, 1.5 km tall. It is drawn 1,150 m out and scaled to look its real
size from there — inside the far plane, and in front of the clouds. That has a
cost: **a bolt can show in front of a mountain further off than 1,150 m.**

**Thunder follows at 343 m a second** — a strike 1.7 km away is heard 5 s
later — and is told to `SoundScape` the moment the flash starts.

**It strikes a flier.** From 45 m up on the broom a strike may be moved to the rider
(see "Flying on the broom").

**Pausing mid-flash puts it out.** No step runs while paused, so nothing would
end the flash; a check before each drawn frame does.

### Not yet

Snow builds no banks against walls. Stone, timber and thatch still do not darken in the rain.

## Sound

**Every sound can be a recording, and every sound can be made in code with Web
Audio** (`src/audio/`). A recording plays wherever its file exists; see
**Recordings** below. Made in code, rain, wind and leaves are looped noise through filters;
thunder is a rumble with a crack in front of it when close; birds are quick
whistled notes that sweep up or down; crickets are a high note chopped into
pulses; doors and house beams creak as separate, uneven ticks ringing through
three wooden resonances, under 25 a second, or they turn into a buzz; footsteps
are short bursts of noise and knocks laid together, one recipe per ground.

| Sound           | Follows                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------- |
| Rain            | how hard it falls; hail harder and brighter, sleet softer, snow silent                         |
| Wind            | its speed, silent below 2.5 m/s, with gusts every 1.5 to 6.5 s                                 |
| Leaves          | the trees within 30 m, nearer louder, from their side; the wind; pines softer, higher          |
| Thunder         | each strike, at the speed of sound; rain, wind and leaves dip to half under it                 |
| Birds           | every dry, sunny day, busiest at dawn; fewer and quieter in winter, cold and cloud             |
| Crickets        | warm, dry, still nights                                                                        |
| Creaks          | bad weather, heard only inside a house, at random times and strengths                          |
| Fire            | the nearest hearth within 10 m: a roar, a hiss and crackles; muffled from outside its house    |
| Footsteps       | the player's strides, a jump and a landing, on whatever ground is underfoot                    |
| Sea             | how far the beach is, which side it is on, how high the waves run, and the wash as it is drawn |
| Deep snow       | how much of it the body is pushing aside                                                       |
| Doors, shutters | opening, falling shut, a bar and a bolt sliding home                                           |
| Tools, sword    | the hoe breaking ground, a swing and a cut, a shovel's scoop, its throw, and the snow landing  |
| Farm work, bed  | sowing, watering, filling the bucket, reaping, pulling, eating, getting into bed               |
| Boars           | a grunt as one notices you or comes for you, soft ones while it roots, a squeal when cut       |
| Menu            | every button and slider pressed                                                                |

**Footsteps** come from `StrideTracker`, which reads only what the player
controller already shows — where the player is, whether they stand on
anything, whether they climb — each simulation step. A stride is 1.1 m plus
8 cm per metre a second, so walking is 3 steps a second and running 4.2,
never more than 6 however fast the travel setting goes. A jump is heard from
the push upward (3 m/s or faster, which no slope or step reaches); a landing
after a quarter of a second in the air, harder the longer the fall. Climbing
is silent. `GroundSurfaces` says what is underfoot, only when a foot comes
down: a short ray finds built things — a bridge, a roof or a branch is wood; a
boulder, a hearth or a wall top is stone; any of them under snow is snow — and the rest comes from the same
numbers that shape and paint the ground: a house floor is wood, a frozen river
or sea ice, water over 5 cm splashes, snow over 3 cm crunches (firmer on your own
trail), the cobbled village street is stone, every other road and tilled soil
dirt, steep ground is stone, the shore sand, grass where grass grows, dirt
above it. **Roads are asked about before the soil**, which says that grass would
grow there: without that every road, and the cobbles, sounded like a meadow.
Checked in the middle and near the edge of all 714 pieces of country road. **The ray must leave
out the player's own body**, which is solid and nearest of all: without that, deep snow and
boulders sounded like wood. Soaked ground adds a squelch.

**Recordings** take the place of made sounds wherever a file exists
(`src/audio/recorded/`, whose README lists every name and the words to ask
ElevenLabs for, and which still have no file). The files are not in this repository, because their licence
forbids sharing them. A take of steps, birds or thunder is cut into its separate
sounds; a take of rain, wind or fire is made into a loop. Measured with 20
seconds of noise: the jump at the seam is a tenth of the largest inside the
sound, the level round it is within 0.1 dB of the middle, and preparing it takes
20 ms with no block over 8 ms. Every loop is brought to one loudness, so a new
file needs no level of its own, only to be even from one second to the next.

**What is done once is heard once** (`src/audio/deeds/`). A door, a sword or a
boar tells the sound what happened and where, and it plays from that side, fainter
with distance and silent past its own reach: 10 m for a window's bolt, 60 m for a
boar's squeal. One table (`deedRecipes.ts`) holds how each is made and how loud it
is, and the menu's click is one of them. The menu has an audio clock of its own,
because the game's is stopped while the menu is open.

**The sea is heard from its beach** (`src/audio/sea/`). The coast's own rule
(`Ground.inlandAt`) gives the distance and the side, with no search: at 15 of 16
places round the island it is within 22% of the true distance to the water, and the
worst says 19 m for 30.
Made in code, each wash rises as the water's edge is drawn climbing the beach. A
calm is heard 80 m inland, and every metre of wave adds 45 m.

| Measured in the running game | All sound | Without the sea |
| ---------------------------- | --------- | --------------- |
| Calm, on the beach           | −39.6 dB  | −48.7 dB        |
| Calm, 60 m inland            | −49.3 dB  | −49.3 dB        |
| Storm, on the beach          | −20.7 dB  | −33.9 dB        |
| Storm, 200 m inland          | −33.4 dB  | −36.2 dB        |

All sound together takes 0.017 ms a frame.

**Under a roof it all sounds as it would indoors**: the rain loses its top end
and its level, the wind becomes a muffled roar, the leaves a murmur, birds and
crickets fade. It uses the same test that keeps the rain off
(`Shelter.covers`). Creaks use the house's walls instead: under the eaves is
not inside.

**Under water every sound is a blur** (`UnderwaterHearing`). While the camera is
below the surface, waves included, what comes from above loses everything over
420 Hz and 4 dB more, splashes and strokes everything over 1,100 Hz, and a low
murmur of the water itself is heard. Measured: a downpour has 67% of its power
over 1,000 Hz in the air and 0.2% under water, a bird 77% and none; thunder at
300 m drops from −15 to −23 LUFS. In the air the stage changes no sample at
all. Going in and out makes no click, and ten seconds of floating in storm waves
never set it off. It asks the camera and not the player's place, which is the
middle of the body and under water at every swim.

**Sound runs on real time, every drawn frame, not in the simulation step**, and
**stops while the game is paused**: it fades out over 0.1 s and the
`AudioContext` is suspended, so nothing plays behind the menu, and a sound cut
off mid-way carries on from there on resume. Footsteps come from the step, so
nothing walks while paused. **A browser keeps sound off until the player
clicks or presses a key**, so it starts at the first of either.

**The mix is balanced by loudness, not by level.** Each sound is rendered
offline and measured in LUFS, as broadcast audio is: weighted for the ear and
averaged over time. A steady hiss is far louder to the ear than a click with
the same peak. The rain was first set by comparing its level with the
footsteps' peaks, and a downpour came out 27 dB over a walking step, loud
enough to hurt at 10% volume. Now a downpour is about 10 LUFS over a step, and
the loudest thunder about 11 over a downpour.

**The last stage is a limiter** (`createLimiter.ts`): a compressor, then a soft
ceiling. Before the mix was balanced, a strike 400 m away in a downpour and a
gale, at full volume, peaked at 1.55 — 289 samples past full scale, which a browser clips as a harsh
crackle. The compressor alone still let 11 samples through, because a crack
arrives faster than a compressor reacts; with the ceiling the loudest mix
peaks at 0.95 and nothing passes. Quieter sound is left alone.

Measured by rendering each sound offline, and in the real island:

| Test                                                              | Result                                                                                      |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Loudness of rain: drizzle, rain, downpour, hail                   | −36.6, −29.2, −25.0, −21.0 LUFS                                                             |
| Loudness of a downpour indoors                                    | −41.2 LUFS, a fifth of the top end                                                          |
| Loudness of thunder at its height, 400 m and 2 km                 | −14.2 and −13.9 LUFS                                                                        |
| Loudness of a walking step, birds, crickets, a gale               | −34.8, −36.4, −32.3, −20.4 LUFS                                                             |
| Wind at 2, 6, 12, 20 m/s                                          | 0, 0.016, 0.058, 0.118                                                                      |
| Loudness of the sea on the beach: waves of 0.07, 0.6, 1.5 and 6 m | −32, −29, −27, −21 LUFS                                                                     |
| Loudness of a step in snow                                        | −34.7 LUFS recorded, −42.6 made                                                             |
| Thunder 1,715 m away                                              | silent until 5.00 s, first sound at 5.01 s                                                  |
| Birds, sunny daytime hours with any                               | all, every month; activity 0.07 in winter, 0.36 in summer                                   |
| Birds singing in rain, over a year                                | never                                                                                       |
| Crickets with the sun up, over a year                             | never; May to October only                                                                  |
| Leaves: no trees; one oak at 20 m calm; five near in wind         | 0; 0.0007; 0.030                                                                            |
| Leaves: pines, indoors, a tree to the right                       | softer and brighter; 0.006 and dull; right 7× the left                                      |
| Creaks inside in a storm, 3 minutes                               | 19, gaps 4.8–13.5 s, peak 0.06                                                              |
| Creaks on a fair day, or outside in a storm                       | none                                                                                        |
| Fire at 1.5 m, 4 m and 6 m inside                                 | 0.032, 0.020, 0.009; about 7 crackles a second                                              |
| Fire through the wall at 4 m; outside at 12 m                     | 0.006 and dull; silent, nothing scheduled                                                   |
| Footstep peaks, walking                                           | 0.08 (snow) to 0.17 (stone); a landing on stone 0.29                                        |
| Ground under the feet, 10 places on the island                    | all right: house, bridge, ford, beach, rock, meadow, upland, boulder, February ice and snow |
| Walking and jumping in the real game                              | a grass step and a jump played                                                              |

## Sun and moon

Both are real astronomy: a latitude of 45 degrees and the sun's place on its
yearly path, fed through the standard horizontal-coordinate conversion. **The
sun is highest at 13:00 all year**, as across most of Europe, and the day grows
and shrinks evenly around that hour:

| Date               | Sunrise                       | Sunset | Daylight | Sun at noon |
| ------------------ | ----------------------------- | ------ | -------- | ----------- |
| 1 March, the start | 07:30, a little south of east | 18:30  | 11.0 h   | 37°         |
| 20 March           | 07:00, due east               | 19:00  | 12.0 h   | 45°         |
| 21 June            | 05:17, north-east             | 20:41  | 15.4 h   | 68°         |
| 21 December        | 08:43, south-east             | 17:17  | 8.6 h    | 22°         |

The yearly path is the standard low-precision solar formula: the world's axis
tilted 23.44 degrees, and an orbit slightly oval, closest to the sun on
3 January. The oval is why the summer half of the year is a week longer than
the winter half. Its one tuned number puts the equinoxes and solstices on 20
March, 21 June, 22 September and 21 December, within hours of where they fall
in 2026. The maths is in `src/world/calendar/solarYear.ts`.

**The moon falls about 50 minutes behind the sun every day** and works all the
way round in 29.5 days: 13 full moons in the first year. It is full on the
first night. It keeps close to the sun's yearly path, so a full moon, opposite
the sun, rides as high as the sun will six months later: 68 degrees on a
December night, 24 on a June one.

Neither body is ever hidden. Below the horizon they keep orbiting under the
platform, so the cycle is one unbroken circle.

```ts
dayNight.sunAndMoon.sunHeight; // -1 under the platform, 1 overhead
dayNight.sunAndMoon.moonHeight;
dayNight.dayNumber; // whole days since 1 January, Year 1
dayNight.setDayOfYear(354); // 21 December, to see the winter moon ride high
```

The maths lives in `src/world/celestialPath.ts`. Brightness and disc colours
live in `src/world/SunAndMoon.ts`.

The moon has a real surface: dark maria and craters, painted procedurally in
`src/world/createMoonTexture.ts`. It is an **emissive texture**, and Babylon
_adds_ an emissive texture to the emissive colour rather than multiplying. So
the moon's `emissiveColor` must stay black or the dark patches wash out.

The sun disc is deliberately yellow, not white. Its halo is added on top of a
blue sky, so a white sun bleeds blue.

## Sun glare and god rays

The sun disc is **0.53 degrees across, the real angular size of the sun from
Earth**. It is a pinpoint on purpose. Two effects carry the drama instead:

- **Starburst glare.** A screen-facing plane with four long spikes and four
  short ones, painted procedurally and blended additively, so it behaves like
  light hitting a lens rather than a decal in the sky. Because it billboards,
  the spikes stay slim and screen-aligned however you turn. One draw call.
- **God rays.** `VolumetricLightScatteringPostProcess` with the sun disc as its
  emitter. Everything else renders black into that pass, so the platform edge
  and the player genuinely cut the shafts. That occlusion is what separates it
  from a painted effect.

The god rays are **detached whenever the sun is below the horizon or more than
25 degrees off the screen's edge**, and so is the halo pass whenever neither
the sun nor the moon is up and near the screen (15 degrees). Each of those
passes redraws the world into its own texture — about 130 and 150 draw calls —
for an effect centred on something out of sight. The halo pass runs for the
view camera only, never the mini-map.

Two Babylon traps, both silent:

- **Detaching `VolumetricLightScatteringPostProcess` leaves its occlusion pass
  running.** Babylon puts that render target in `camera.customRenderTargets`,
  and detaching only takes the post-process off. It drew the world in black all
  night, and with sun rays switched off in the menu. `SunGodRays` takes the
  target off the camera too.
- **An effect layer's `camera` option is not enough.** It stops the layer's
  texture being drawn for other cameras, but the layer is still merged onto
  every camera's picture. The halo is switched with `isEnabled` before each
  camera draws instead (`CelestialGlow`).

Tuning lives in `createSunGlare.ts` (spike count, reach, width) and
`SunGodRays.ts` (exposure, decay, weight, density, samples).

## Sky and clouds

The sky fades from deep blue overhead to pale at the horizon, with a halo round
the sun and a warm band along the horizon under a low sun. The clouds in it are
**real 3D volumes**, built the way Guerrilla built Horizon Zero Dawn's (Nubis)
and lit the way Frostbite lights its clouds (Hillaire 2016). They drift with
the wind, change shape as they go, are lit by the time of day, come and go with
the weather, cast shadows on the island, and dim the sun when they cross it.

### Three spheres round the eye

| Sphere     | Distance | Why there                                                    |
| ---------- | -------- | ------------------------------------------------------------ |
| Sky        | 1,398 m  | behind everything; inside the 1,400 m far plane              |
| Sun, moon  | 1,390 m  | in front of the sky                                          |
| Cloud veil | 1,300 m  | in front of the sun and moon — the moon's near face included |

Clouds are drawn into the veil, which is depth-tested like anything else: land
in front of it hides the clouds behind it, and a cloud in front of the sun
hides the sun. The land between 1,300 m and 1,400 m is behind the veil too,
which is harmless — the fog has fully hidden it by 1,200 m.

**Distance alone does not put the discs behind the veil.** Cloud makes a disc
partly see-through (`mesh.visibility`), and Babylon draws see-through meshes
last, in the order of their `alphaIndex`. Without one the moon was drawn after
the veil: a sharp, full moon on top of an overcast sky. The discs are at -2, the
sun's glare at -1, the veil at 0.

### How a cloud is drawn

1. **Noise, built once.** A 64³ volume of Perlin-Worley lumps, a 32³ volume of
   finer Worley that eats the edges into wisps, and a 256² map of where clouds
   grow and how tall. 671 ms of arithmetic, done in a **Web Worker** so the game
   keeps drawing; the sky is clear for that moment.
2. **The march.** Every frame, a ray per pixel of a smaller target — half the
   screen's width and height on High, a quarter on Low — steps through the
   layer from 1,400 m to 3,600 m up: 72 steps on High, 40 on Low. The layer is
   a shell round a real-sized Earth, so clouds sink to the horizon instead of
   running flat to infinity.
3. **The light.** At each step inside cloud, a second short march toward the
   sun finds how much light gets there. Three octaves of ever-weaker absorption
   stand in for light bouncing many times inside, which is why thick cloud
   glows grey rather than going black; a forward-leaning phase function gives
   the silver lining when you look toward the sun.
4. **Blending frames.** Each frame starts every ray at a different offset and
   keeps 86% of the last frame, turned to follow the camera. Clouds are far
   enough away that turning is all that moves them on screen, so there is no
   motion to track: a few dozen steps a frame add up to a smooth picture.
5. **The veil** turns each pixel's direction back into the position the march
   drew it at, and lays it into the scene.

The numbers that decide the look are one table, `shaders/cloudLook.ts`.

### Light through the day

- **Day:** the sun's colour and strength from the time-of-day table.
- **Sunset:** clouds keep the sun after the ground has lost it — from 1.4 km
  up the horizon is several degrees lower — so they light up orange from
  below while the island is already in shadow.
- **Night:** the moon, faintly, once the clouds have lost the sun too.
- **Overcast** is bright grey, not dark blue: sunlight that has bounced many
  times comes out of every side of a cloud, thinning with the cloud above,
  which is what gives an overcast its lighter and darker patches.

### Among the clouds, and over them

The broom goes up to 4,200 m, so a cloud can be flown into, through and over.

- **The march starts at the eye**, under the layer, in it or over it. Nothing of it
  differs under 240 m, so the view from the ground is the same as before.
- **Near the eye the cloud is thicker and has finer wisps** (`cloudLook.ts`). At its true
  thickness one flew through a pale haze and saw no edge.
- **The veil changes places.** Clouds are behind the mountains from below and in front of
  them from above. The order of everything see-through is in `seeThroughOrder.ts`.
- **The weather has a second answer up there** (`weatherAloft`): rain and fog stay under
  the clouds, over them the sky is blue and the wind half as strong.
- **The whole land shows below** (`src/world/overview/`), painted once after loading. The
  real one is only built 1,200 m round the player.
- **The sky is open 5 km past the end of the ground**, from 900 m up: most clouds stand
  out there, and in fair weather none was in reach at all.
- **The clouds' targets must clamp** (`createCloudMarch`): repeating, a line of the picture's
  other edge showed along the screen's.

| Frame, median and slowest 1%, no limit | WebGPU        |
| -------------------------------------- | ------------- |
| On the ground, fair                    | 4.3 / 11.6 ms |
| On the ground, a storm                 | 4.2 / 11.8 ms |
| 150 m up                               | 3.9 / 5.9 ms  |
| 700 m up                               | 2.4 / 4.3 ms  |
| In a storm cloud                       | 1.7 / 3.6 ms  |
| Over the clouds                        | 1.7 / 3.3 ms  |

High up is cheaper than the ground, because no grass and no house is drawn. WebGL2 went
from 4.9 / 10.9 ms on the ground to 1.1 / 2.3 ms on top. RTX 4050 laptop, 1600 by 900.

### Weather

Cover and wind come from the weather (see [Weather](#weather)); the wind a
kilometre and more up blows at 5 m/s plus 1.8 times the wind at the ground.

**In rain and storms the clouds keep their shape.** Only fog fades them out;
rain fades them by a third of its murk at most. At full cover every lump
merged into one even sheet, so **cover is held back by a fifth of the
weather's darkness** (`CloudWeather`): a black storm is drawn at 82% and keeps
thick and thin parts, while a plain overcast is as before. The shadows take
the same cover. And a storm's darkness (`cloudDark`) takes up to 60% of the
sky's light off thick cloud, less off thin, so the cores go dark and the
shape shows.

**A storm's base hangs lumpy** (`stormBase` in `cloudLook.ts`): where the cloud
noise is thin, the base lifts by up to 22% of the layer, about 480 m. With the
sun overhead a flat base lit evenly from above read as one dark ceiling; now it
hangs in lobes. The lift, with its fade, stays below 30% of the layer, the one
height the cloud shadows sample, so the shadows are exactly as before — lift it
higher and the sky and the shadows on the ground disagree.

| Storm sky, WebGL                     | Spread | Texture |
| ------------------------------------ | ------ | ------- |
| Facing a low sun, before this work   | 8.2    | —       |
| Facing a low sun, now                | 20.5   | 4.40    |
| Midday, looking up, before the lumps | 1.6    | 0.08    |
| Midday, looking up, now              | 3.8    | 1.04    |

Spread is how much brightness varies across the sky; texture is how far each
pixel differs from a 25-pixel blur of the picture, so a smooth gradient counts
for nothing.
**The drift runs on real seconds, not game hours** — a game day is twenty
minutes, and on the game clock clouds would race across the sky.

### Shadows, and the sun going in

Every standard material — ground, grass, houses, trees, stones, water — gets a
material plugin that dims **only the directional lights**, the sun and the
moon, by the cloud between them and the pixel. The sky's light and the fire
indoors are untouched. Because the light is dimmed rather than the pixel
darkened, a tree's shadow fades under a cloud the way a real one does.

The cloud is sampled once, low in the layer where cumulus are widest, with the
same weather, cover and shape noise the clouds are drawn from — so each shadow
is the shape of its cloud and moves with it. A CPU copy of that formula tells
the halo, the glare and the god rays when the sun is behind a cloud.

| Measured over 16 km, midsummer or March | Share of sunlight reaching the ground |
| --------------------------------------- | ------------------------------------- |
| No cloud                                | 100%                                  |
| Broken sky                              | 66% on average                        |
| Overcast                                | 22% on average                        |

Over a small area the share depends on which clouds happen to lie toward the
sun. A low sun looks up at cloud kilometres away: over 2 km round the village,
a broken sky let through 80% at midsummer noon and 38% at noon on 1 March,
because the March sun was looking through a cloudier patch 2.7 km south.

### Stars

At night the sky is full of stars, crowding along the Milky Way, and turning.

- **About 10,000 stars, 5,000 above the horizon at once** — worked out from the
  shader's own formula, and close to the real naked-eye sky. Brightness
  follows a steep curve, so most are faint and a handful are bright, and each
  has a colour from blue-white to orange-red.
- **Nothing is stored.** The sky is cut into the six faces of a cube, 150
  cells a side; each cell holds a star or not by a hash of where it is. Cells
  near a cube corner cover less sky, so fewer of them hold one, or the corners
  would be crowded.
- **The Milky Way** lies along the real galactic plane, brightest toward the
  galactic centre and split by dark dust lanes, with extra faint stars crowded
  into it.
- **The sky turns** about the celestial pole, 45 degrees up in the north, once
  every 23 hours 56 minutes — four minutes faster than the sun, as in reality.
  That is one extra turn a year, so each date has its own night sky, the same
  every year: the Milky Way's bright core stands due south at midnight in late
  June, and in December it is below the horizon all night.
- **Twilight and moonlight brighten the sky itself.** The faint stars stay
  under it and come out as it darkens; under a full moon only the brightest
  are left, and the Milky Way is gone.
- **They twinkle**, more near the horizon, where their light crosses more air
  and fades to nothing at the horizon itself.
- **A shooting star** crosses every 25 to 90 seconds on a clear night.
- **Clouds hide them, and so does rain or fog.** Thick air fades the clouds
  out, and the stars behind would then shine through a storm, so they are
  dimmed by the clouds that are no longer drawn (`skyThrough.behindClouds`),
  and dark storm cloud lets none through at all. The sun and moon discs are
  dimmed the same way — the sun once showed through a storm as a white dot —
  leaving only a soft glow where the sun is. Through a night thunderstorm no
  star shows; a clear night is unchanged.

Two traps. **A star's distance from the pixel is taken from the difference of
two directions, never from 1 − dot**: near 1 a float has too few steps left, and
every star came out square. And **no star sits in the row of cells along a cube
edge**: the next face never looks at them, and one there was drawn cut in half.

### Written twice

The game runs on WebGPU where the browser has it. Babylon can translate WebGL
shaders for WebGPU, but only by downloading two compilers from its own servers
the first time, which would make the sky depend on someone else's network. So
every new shader exists in **GLSL and WGSL, line for line alike**: the march,
the sky, the veil and the shadow plugin. Both were checked rendering the same
picture.

### Cost

Three draw calls: the sky, the veil and the march. The march is the expensive
part and scales with pixels × steps: at 1080p, High traces 518,400 rays of 72
steps and Low 129,600 of 40, about a seventh of the work. Whole frames are measured in
"Among the clouds, and over them".

## Night lighting

Three numbers decide how dark night is. All are named constants:

| Constant         | File              | Meaning                               |
| ---------------- | ----------------- | ------------------------------------- |
| `STARLIGHT`      | `ambientLight.ts` | Floor on a moonless night             |
| `MOONLIT_SKY`    | `ambientLight.ts` | Extra sky glow from a high moon       |
| `MOON_LIGHT_MAX` | `SkyLight.ts`     | The sky's light while the moon has it |

**A closed sky takes the moon's light off the land** (`moonlightLeft` in
`sky/skyThrough.ts`): both its directional light and its share of the sky's glow
fall to 12% by 92% cover, and in fog. Before, a rainy night was as moonlit as a
clear one. Broken cloud takes nothing here, because its shadows already dim the
ground they fall on. It never reaches zero, so a little moonlight always gets
through.

The ground's `diffuseColor` matters as much as any of them. A near-black ground
reads as unlit no matter how strong the light is.

### Lanterns and lit windows

**52 lanterns** (`src/world/nightLights/`): one beside every door, 12 on posts
down both sides of the village street, and 3 round each hamlet green. A door
lantern hangs 2.1 m up, on whichever side of the door has more wall before a
corner or an open shutter. Posts stand 2.2 m in from the doorsteps and at
least 3 m from any door. They are solid, keep the grass off, and cast sun
shadows. Each settlement's lanterns are three meshes — iron, posts, glass —
and go with its houses: the glass as far as the houses are seen, the iron and
posts only as far as their trim.

| What              | When                                                                          |
| ----------------- | ----------------------------------------------------------------------------- |
| Lanterns          | from dusk (sun under 0.1) to dawn, and by day once storm darkness passes 0.8  |
| A house's windows | from its own dusk (sun under 0 to 0.08) until its own bedtime, 22:00 to 24:00 |
| Nothing           | after midnight, the windows; every house is asleep                            |

Each house's dusk, bedtime and colour of light are hashed from its name, so
the village goes dark one house at a time and the same way every night.
**Every shutter starts shut, and the glow shows through the cracks** — the
1.2 cm between planks and the 2.5 cm round the edges. It is one unlit sheet
per lit window (`WindowGlow`), thin instances in one draw call, 5 cm inside
the wall's outer face. It has no back, so from inside the room the window
looks out on the night.

**None of it is a Babylon light.** The scene is at its four, and a fifth
silently stops one of the others being used. `NightLights` picks the lamps
nearest the eye each step — the lanterns, and the light each lit window spills
outside — into a list of 32 that every standard material reads
(`LampLightPlugin`, registered in `main.ts` before the world is built). The
shader adds their light after the scene's own: surface colour, facing, and a
fall-off to nothing at 7 m for a lantern and 3.5 m for a window. A shut
window spills a quarter of an open one's light.

- **A lamp on a wall lights nothing behind that wall's face**, so a door
  lantern does not light the room. Inside a house, light from every lamp not
  on its own walls stops at the wall facing it.
- **No shadows from lamps.** A lantern's light passes through a post or a
  person; at a few metres of warm glow the eye does not catch it.
- **Swapping in and out is faded.** Each lamp fades over the last 6 m before
  the edge of what is chosen, so the one that drops out as the player walks
  goes at no strength. A window's spill counts as 4 m further off than it is,
  so it gives way to a lantern.

Why 32: in the middle of the village street 65 lamps are within 40 m. With 16,
only 4 of the 14 lanterns lighting ground within 15 m of the eye were at full
strength; with 32 it is 12 of 14, and every one at the other test points.
Each pixel loops over the list and skips a lamp out of reach with one
distance test. By day the list is empty and the loop ends at once.

## Saving, and tomorrow's weather

**A saved game holds only what the date cannot rebuild** (`src/save/`): the
clock, where the player stands, broken ground, what they carry, dead boars, the
weathers the menu held and when, and snow that was dug, ploughed or heaped.
Everything else — the weather, the snow, the wet
ground, the sky, the growing year, every lit window in the village — is a
function of the hour, so restoring the hour brings all of it back.

**Three slots, in IndexedDB.** Each save is a header (the clock, time played,
when, where) and one **section per system**, each with its own version and
its own upgrades. Adding something to the save is one section file and one
line in `SAVE_SECTIONS`; an older save without it loads with that system as a
new game has it. `src/save/README.md` has the recipe.

- Written every 20 real seconds, and again when the tab is hidden or closed
  (`GameSave`). A write is one record in one transaction, committed at once.
- The clock is restored where the day and night are built
  (`DayNightCycle({ startHours })`), so the wet and snow trails replay from
  the restored date rather than jumping to it.
- **A save that cannot be read is never written over.** One bad section
  refuses the whole file; the game starts new with saving off, and the menu
  says why. The file can still be exported.
- The save that was kept in the browser's simple storage before slots
  (format 1) moves into slot 1 on the first start. The old entry is removed
  only once the copy has been read back.
- No storage at all — a private window, storage turned off — and the game
  runs, and says it will not be kept.

Measured in headless Chrome (WebGPU): a save is 635 bytes; writing it on
`pagehide` blocks the page for 0.3 ms; a save made as the tab is closed is
there when it opens again.

**Saves in the menu.** Play another slot (this one is saved first, then the
page reloads), start a new game in an empty one, export a slot to a JSON file,
or import a file into an empty slot. Delete asks twice. `npm run check:saves`,
part of the build, loads a real save of every layout and version and refuses
damaged and newer ones.

Dug and heaped snow is saved in blocks of 5 KB, at most 300, at 5 cm a texel. The
blocks are packed once and kept until they change, so a save costs 0.15 ms for a
few holes. Measured across a reload: a heap 1.13 m high came back 1.12 m high.

Not saved, deliberately: plain footprints, which the wind fills anyway, snow on the
floors indoors, which doors and shutters were left open, and whether the game was
paused.

**The forecast is not a guess.** `forecastFor(day)` runs the same functions of
the date the day itself will run (`sampleWeather`, `dayPlans`), sampling every
hour from 05:00 to 22:00 and naming the day by the worst of it, with the
climate's high and low. Checked over a year: it says rain on exactly the 365
days out of 365 that turn out wet or dry — it cannot disagree with what turns
up, because it is the same arithmetic. It is published once a day and shown in
the stats panel as "Tomorrow".

## The growing year

Everything that grows reads one curve of the calendar
(`src/world/seasons/seasonLook.ts`): how much is in leaf, how far it has
turned, blossom, leaves falling, how dry and how dormant the grass is, and how
many flowers are out. Each is a ring of keyframes eased between dates, never a
step at a month's end — a wood does not come into leaf overnight, and the
player can jump the clock to any date and must never see the world snap. The
biggest change anything makes in an hour is 0.005.

| Date        | Trees                          | Grass         | Flowers |
| ----------- | ------------------------------ | ------------- | ------- |
| 20 March    | buds break                     | waking        | none    |
| 10 April    | in leaf, blossom at its height | fresh green   | opening |
| 15 May      | full leaf                      | deep green    | full    |
| 10 August   | full leaf                      | driest, straw | full    |
| 25 October  | turned, half down              | green again   | over    |
| 15 November | bare                           | going dull    | none    |
| January     | bare, pines green              | dormant olive | none    |

**A leaf's colour is one number in one material.** Every tree of a kind shares
one leaf material, so the whole wood turns in four writes a step
(`leafColours.ts`): summer green mixes to that kind's autumn colour, then
spring lightens what is left, then the flowers go over both. Oak turns russet,
birch gold, willow pale yellow. **A pine is green in every month**, and keeps
every needle.

**A material must have its own copy of a colour that is written to.** The leaf material
was handed the kind's own summer colour (`diffuseColor = colour`), and the season is
written into it every step. So the first step changed what "summer green" meant, and after one
second of play every oak stood in autumn brown, in May. `clone()` it.

**A tree loses its leaves two ways at once** (`leavesLeft`). Up to half of its twigs are no
longer drawn, which is a smaller count and costs nothing. On the other half the leaves come
down one by one, and the bare twigs stay. A bare tree is the cheapest a tree ever is.

**Falling leaves come off real trees** (`LeafFall.ts`): 220 of them at the
height of the fall, each dropped from the canopy of a tree within 45 m and
given back to another when it lands, tumbling as it goes. They move on the
step's seconds, which are real seconds, so they stop with everything else when
the game is paused.

**The grass is five vertices.** The whole 200,000-blade field is thin
instances of one blade, so the season's colour is written into that blade's
five vertex colours and every blade follows for nothing — the same trick the
sway and the snow burying already use. It is written only when the colour has
actually moved.

**Wildflowers are hashed from the ground, never stored** (`Wildflowers.ts`):
every 1.4 m square of ground may carry one, and whether it does, what colour it
is and which way it faces come from the square itself, as a grass blade's place
does. Up to 600 stand within 26 m of the player, in one draw call, and the
meadow is the same every time you walk back. They open across spring, are out
from May to July, and are gone by September — or under any snow.

**Frost is a function of the moment, not of the date** (`frostAt.ts`): cold
enough, under a sky clear enough to have lost its heat overnight, and not yet
burnt off by the sun. A light frost goes soon after sunrise; below −2 °C a hard
one lies all day. `FrostPlugin` whitens whichever side of a surface faces the
sky — the same test the snow makes — on the ground, the houses, the stones, the
bridges and the trees, and it runs before the snow so snow lies over it. Grass
takes its rime through the blade's vertex colours instead.

## The island

One island about two kilometres across, with sea to the horizon on every side.
The coast is not a square and not a circle: five sine waves round the compass
give it its large shape, and a domain warp — moving each point before asking
the island about it — bends that into bays and headlands.

|               |                                                           |
| ------------- | --------------------------------------------------------- |
| Coast         | 840 m to 1248 m from the middle                           |
| Tallest peak  | about 214 m, snow above 95 m                              |
| Settlements   | all on level ground at exactly y = 0                      |
| Sea level     | 2.5 m below the settlements                               |
| Height grid   | 769 x 769 samples, 4 m apart, in 49 tiles of 512 m        |
| View distance | the render distance, 300 m to 1200 m; haze from 35% of it |
| Far plane     | 1400 m, whatever the render distance                      |

**Every settlement sits at exactly zero**, and that is why the sea is below it
rather than at it. Every house, door and hearth was built assuming a floor at
zero; the terrain flattens each settlement's ground to zero and eases the
relief away around it, so none of that code had to change. People settle in
the flat bits — scattering villages over finished terrain would put a door
three metres up a hillside.

Every settlement is also unioned into the coastline as a disc of land of its
own. The coast is noise, and noise does not know where people live.

### Fog is what makes a horizon

Without it the sea is a sheet of one colour meeting the sky along a hard
line, and a house 900 m away is a sharp little model sitting on the land.

It is **linear** rather than exponential. Exponential fog thins out but never
finishes, so geometry would still be faintly visible at the moment the far
plane cut it in half. Linear fog reaches full sky colour at the render
distance — 1200 m at most, safely inside the 1400 m clip — so nothing is ever
seen to pop.

Babylon measures it along the **straight line from the eye**, not the depth
into the screen (`length(vFogDistance)` in its shader). So past the render
distance everything is fully hidden in every direction, the corners of the
screen included — which is what lets the world skip building anything there.
See [Render distance and streaming](#render-distance-and-streaming).

The colour is not a constant. `DayNightCycle` pushes the sky colour into it on
every step, or the world would sit in grey smoke at midnight.

The weather can bring it closer: fog, a downpour or a blizzard shortens the
visibility, and the haze then thickens from close by rather than from a third
of the way out. It never pushes the fog further than the render distance.

### The sky moves with you

The sun and moon used to hang 800 m from the **world origin**. On a 200 m map
that reads correctly, because the player is never far from the middle of it.
On a 2 km map it is badly wrong: walk a kilometre and the sun swings across the
sky, because you closed a real fraction of the distance to it.

They are now placed relative to the player, which is what "far away" means,
and 1,390 m out rather than 800 m, so that clouds can pass in front of them —
see [Sky and clouds](#sky-and-clouds). Their materials also set
`fogEnabled = false`: they sit deep in the haze, and would otherwise fade into
the sky they are supposed to light.

## Terrain

**One height function makes the whole island** — sea floor, beach, shallow
shelf, rolling hills, three mountain ranges, and level ground under every
settlement — in `src/world/terrain/terrainHeight.ts`. It is sampled into a
grid, and nothing reads the function after that.

**Everything reads the grid**: the mesh, the player's feet, the grass, the
trees, the stones. Reading the function directly would give the player a
different surface from the one drawn — the mesh is flat between its corners
and the function is not — and the difference shows up as feet sinking into
hillsides or hovering over them. `HeightGrid.heightAt` splits each cell along
the same diagonal the mesh does, so they match exactly.

### The grid is kept in tiles

The grid is held in tiles of 512 m (128 samples a side), each grown from the
land's plan the first time anything needs it. This is the first step towards
the Crescent, about 16 times today's land: one array of it at 4 m would be
67 MB a layer and take seconds to fill.

1. **The plan** (`landPlan.ts`): the spring hills and the rivers, decided in
   the island's own order. A hill's height comes from the ground at its
   spring; a river's level from the lowest ground across its width. Those few
   thousand samples are worked out one at a time. 26 ms.
2. **The tiles** (`buildGroundTile.ts`): every sample is shaped in a fixed
   order (`shapeSample`): grown, smoothed on high ground, raised behind each
   spring, cut by each river. Each step reads only the sample itself and the
   plan, so a tile needs no neighbour, and a tile built twice is the same.
3. **The workers** (`TileWorkers.ts`): up to four, kept for the whole game,
   each given the plan once and then one job at a time, tiles before
   anything else. Whatever reads a tile no worker has grown yet builds it on
   the spot. If a worker fails, the rest of the work is done on the page.

**It is the same ground to the last bit.** Heights are rounded to 32 bits
after every step, as they were in the single array. Checked on all 591,361
samples and every river level, and on everything built from them: roads,
river water, bridges, springs, the mountain shade, the world map, the patch
tree and the drawn ground, in Node and from the workers in Chrome.

Measured on production builds, two boots each:

|                                          | One array      | Tiles in workers |
| ---------------------------------------- | -------------- | ---------------- |
| "Raising the island" stage               | 561 ms, 551 ms | 465 ms, 468 ms   |
| Page held up in that stage               | 558 ms, 548 ms | 317 ms, 325 ms   |
| Ground and river arrays in memory        | 7.7 MB         | 4.6 MB           |
| Reading one sample / one height (steady) | 1.1 ns / 16 ns | 3.6 ns / 29 ns   |

The slower reads cost well under 0.1 ms a step: the hot paths that read
heights in bulk (building patches, placing grass) are bounded by their own
time budgets. **Never add a pass over the whole grid**, and never write to it:
a new change to the ground is one more step in `shapeSample`, reading only
the sample and the plan, rounded to 32 bits — or tiles stop agreeing with
each other and with the plan.

### Only the ground near the player is grown

On today's island every tile is grown during loading, as before. On a bigger
world most tiles are grown only when the player comes near, and nothing that
reads the whole land reads the tiles.

1. **The tiles kept** (`keptTiles.ts`), grown before anything is built: the
   box round every settlement and 1,280 m past it, and every tile a river's
   channel or valley reaches. Everything built once at the start reads only
   these: the roads, the rivers and bridges, the stones and the dens. A tile
   no river reaches is known to have no river, so `riverAt` never grows one.
2. **The coarse ground** (`coarseGround.ts`): the whole world every 8 m, each
   value the grid's own sample there, to the bit (`shapedHeightAt`). The
   workers grow it after the kept tiles, while the village and the woods are
   built; loading waits only for the tiles. The mountain shade and the big
   map read it (`landOverview`); both wait for it, and neither is needed for
   the first frame. On today's island it is read from the tiles instead.
3. **The roots of the patch tree are grown when they come near**
   (`patches/RootSlot.ts`): once the eye is within the render distance plus
   `ROOT_AHEAD` (256 m) of a 1 km root, its tiles are asked of the workers
   (`HeightGrid.holds`), and when they are in, its 85 patches are grown one
   at a time within `ROOT_BUDGET_MS` (1 ms) a step (`growPatch`). A grown root
   is kept. A root grown that way is the same as one grown at once, checked.
4. **The opening grows its tiles first**: `WorldStreaming.growAround` asks
   the workers for every tile the roots round the player read, and `prime`
   then finds them there. A teleport primes at once; it grows any missing
   tile on the spot, which the village's tiles never are.

Tiles are never dropped. A player who walks the whole Crescent ends with all
572 tiles, 36.6 MB: dropping far ones is possible later, once nothing reads
a far tile.

### The Crescent, behind a switch

**`?world=crescent` builds the Crescent instead of today's island**
(`src/game/chosenWorld.ts`). Without it the game is today's island, bit for
bit. The Crescent stays behind the switch until it is playable.

The Crescent is the land on the design plan's map: about 52 km² round the
Sound, with today's island as its western horn, the Wheatlands. Its grid is
13.3 by 11.3 km, 572 tiles, on the same 4 m lattice and tile edges as today's
(`CRESCENT_EXTENT`). Every grid now carries its extent: its corner, columns
and rows (`gridExtent.ts`).

1. **A painted height map**, `public/terrain/crescent-height.png`: 832 × 704
   pixels, 16 m each, 16-bit greyscale. A pixel holds centimetres above
   −100 m, so 10,000 is sea level. Row 0 is the north edge, at z = 6,128;
   column 0 is the west edge, at x = −2,560.
2. **Read in the browser** (`readHeightPng.ts`), unpacked by the browser's
   own `DecompressionStream`, with no library. Anything but plain 16-bit
   greyscale is refused by name.
3. **Turned into two fields** (`paintedLand.ts`): how far each pixel is
   inside the land, from an exact distance transform blurred twice, and how
   high the land rises.
4. **Joined to today's island** (`landInside`): whichever coast is further
   out wins, rounded over 120 m where they meet. The painted coast gets a
   gentler wobble of its own, 35 m over 380 m.
5. **Relief on top**: today's hills and mountains, then the painted rise,
   roughened into ridges where it climbs past 30 m (`paintedRelief`).

**Today's island is untouched.** With no painted land every function takes
its old path. Checked against the build before: heights, rivers, roads,
bridges, the mountain shade's heights and sweep, the map's fields and frame,
the patch tree and the drawn ground all match to the bit.

**Far from today's island its coast is not worked out at all**
(`ISLAND_REACH`): past its widest possible reach it cannot be the coast
further out. That halved the time to grow the Crescent's grid.

Today's three rivers ran to today's coast, which is now inland. On the
Crescent each runs on to the new coast and 250 m out to sea
(`CRESCENT_RIVERS`).

**To repaint the map**, keep its size, 16-bit greyscale and the encoding
above, and save over the file. Blender, Krita and most terrain tools write
16-bit PNG. Land is anything above 0 m; the sea's depth is ignored, because
the shelf and seabed come from the distance to the coast.

What follows the world's size:

| System         | On a bigger world                                                     |
| -------------- | --------------------------------------------------------------------- |
| Sea            | Centred on the grid, its longest side plus the view distance each way |
| Roads          | Surveyed over the settlements and 1,200 m round them                  |
| Mountain shade | Swept whole on the coarse ground; a 3,072 m window goes to the GPU    |
| World map      | Framed on the grid's middle, a 2 km scale, the coarse ground at 8 m   |
| World edge     | Puts the player on the nearest beach                                  |

Measured on the draft, both worlds. Node runs on one thread, with no
workers; the rows marked "busy" were timed on a busier machine than the
rest, where today's island took 0.43 s instead of 0.29 s.

|                                                | Today's island | Crescent     |
| ---------------------------------------------- | -------------- | ------------ |
| Plan and the tiles grown at start, Node, busy  | 0.43 s         | 1.3 s        |
| Tiles grown at start                           | 49 of 49       | 64 of 572    |
| Coarse ground, Node, busy (in workers, later)  | from the tiles | 2.3 s        |
| Rivers, roads and patches (`Terrain`), busy    | 0.25 s         | 0.31 s       |
| Patch roots grown, standing far off then 1 km  | all 9          | 17 of 120    |
| Worst step walking at 25 m/s, page's share     | 0.2 ms         | 5.1 ms       |
| Map fields, busy                               | 0.07 s         | 0.24 s       |
| "Raising the island", Chrome, dev build, WebGL | 1.2 s, 0.8 s   | 1.6 s, 1.1 s |
| Height and river tiles at start                | 3.6 MB         | 5.0 MB       |
| Coarse ground                                  | none kept      | 9.4 MB       |

Before roots and tiles were grown near the player, the Crescent's
"Raising the island" took 2.5 s and 3.3 s, and its tiles 36.6 MB. Its map
now paints in 0.73 s, from 0.91 s. The 5.1 ms step is the patch meshes'
2.5 ms budget, the roots' 1 ms and the one patch that overran; the tiles
themselves are grown in the workers.

### Stones, dens, snow and names on the new land

Past today's island the Crescent gets what the island has, by the island's
own rules and densities. Today's island and everything inside its 2.5 km
square stay exactly as they were: checked against the build before, its
heights, stones, grass outlines, dens, boars, trees, map names and snow all
match.

1. **Stones, one 512 m tile at a time** (`rocks/StoneTiles.ts`,
   `rocks/tileStones.ts`). A tile is worked out once, when the player comes
   within the stone range plus 200 m of it and its ground has grown, and
   never again. It is seeded by the tile, so it always gives the same
   stones and nothing is saved. It gets 48 tries, what the island throws at
   the same area (1,139 tries for 420 stones over 2.5 km), and keeps each by
   `roomForRock`. Stones keep 2.7 m inside every tile edge, and 5.4 m outside
   the island's square, so no tile waits on another's stones and the order
   tiles come in changes nothing.
2. **Spread over steps.** A step makes 16 tries at most, and gives one
   waiting stone its grass outline (a third of a millisecond, up to one for
   the biggest), which goes into the grass grid with `GrassBlockerGrid.add`
   and `Meadow.refreshArea`. A stone can be built only once it has one.
3. **Dens, all at once on the coarse ground** (`creatures/wildDens.ts`). The
   map marks every den, and finding them on the fine ground would grow every
   tile. So once the coarse 8 m ground has grown, 4.5 tries a square
   kilometre are thrown at the whole world, kept by the island's rule
   (`isWild`) read through `coarseFooting`, and kept 280 m apart. A boar at
   a far den is stood on the ground only when it first wakes: reading the
   ground under it at the start would grow its tile on the page.
4. **The Spine keeps a snow cap**: seven circles of 1,300 m along its ridge
   join `SNOWY_RANGES`. Together they hold every metre of it above 95 m, and
   none reaches today's island's grid.
5. **Names on the map** from the design plan's map of Frisland: the
   Wheatlands, the Spine, the Saltmarsh, the Sound and the Long Spit. The plan
   names no islet but the Isle of Mists, which is not painted.

| Measured on the draft, Node, a walk at 25 m/s over 11 km | Crescent    |
| -------------------------------------------------------- | ----------- |
| Tiles worked out on the walk                             | 72          |
| Stones they gave                                         | 1,515       |
| Stone work a step, on average                            | 0.11 ms     |
| Worst step with a tile or an outline in it               | 1.6 ms      |
| A step's share of one tile, at most                      | 0.43 ms     |
| Tiles grown on the page by any of it                     | 0           |
| Dens past the island, worked out once                    | 80, 2 ms    |
| Dens per km² of wild land, island 2.64                   | 2.74        |
| Stones built round a spot on open land, Chrome           | 37 in 250 m |

Two things made that step cheap. Each try used to measure all 805 road
segments, 26 µs, for a tile worth 3.3 ms; `nearRoad` now measures only
those in the squares round the place, 0.4 µs. And a tile's 48 tries and its 40
outlines are spread over steps; done in one step they took 3.6 ms.

The forests stand on the Crescent too (below, "Forests"). Not yet there: houses and
roads stay on today's island.

### The ground is not a collision mesh

The player stands on the grid, read directly, and is lifted onto it after
every move. Babylon's collision solver never sees the ground at all.

That is the fix for getting stuck and for invisible walls. Both came from the
solver resolving the player against two surfaces at once — the ground and a
rock sitting on it — and finding no way out of the crease between them. With
the ground out of the solver there is no crease to be caught in. Collision
meshes are now only houses, trees, stones and bridges.

|                     |                                                                    |
| ------------------- | ------------------------------------------------------------------ |
| Ground              | patches of 32 x 32 cells: 128 m at 4 m up to 1024 m at 32 m        |
| Built at spawn      | 172 patches in 76 ms; all 274 full-detail squares were before      |
| Never built         | patches wholly on the deep sea floor, and past the render distance |
| Draw calls at spawn | 1,259 in the browser, every pass counted; 1,552 before             |
| Ground contact      | 0.03 ms per step, slopes and water included                        |

### Detail falls away with distance

The ground is a tree of **patches** (`src/world/terrain/patches/`). Every patch
is a mesh 32 cells square, whatever its size: at level 0 that is 128 m with the
grid's own 4 m cells, and each level up is twice as wide with cells twice as
big. Nine level-3 patches of 1024 m cover the whole grid. Every patch costs the
same to build (0.44 ms) and to draw (2,048 triangles).

**Every patch knows how wrong it would look** before anything is built: its
error is the furthest its mesh strays from the true ground, measured at every
sample it skips. A parent's error includes its children's, so a patch never
looks good enough while a quarter of it does not.

A patch splits into its quarters when either is true:

- **It strays by more than a pixel and a half** at its distance — error above
  0.0015 of the distance, on a 1080-line screen at the default field of view.
  Small enough that a patch changing level is not seen to move.
- **It is inside the full-detail ring**: 160 m for level 1, doubling per level.
  Height error alone would let flat ground go coarse under your feet, because
  coarse is exact where the ground is flat. The colour would not be: the sand
  line and the speckle are per vertex, and 32 m apart they smear.

It merges again only when its need falls to three quarters of that, so a patch
on the line does not swap back and forth as the player sways.

| Level | Cells | Error: median | 90%    | worst  |
| ----- | ----- | ------------- | ------ | ------ |
| 1     | 8 m   | 0.58 m        | 2.78 m | 9.8 m  |
| 2     | 16 m  | 2.77 m        | 7.70 m | 12.7 m |
| 3     | 32 m  | 6.64 m        | 16.1 m | 24.4 m |

So **meadows go coarse from about 400 m, and mountains, river channels and the
coast never do** — they are exactly what you would see jump. At spawn that is
131 patches at level 0, 38 at level 1 and 3 at level 2.

**No hole, ever.** A drawn patch that wants more detail stays on screen until
all four quarters are built, then is swapped for them in one step; four
quarters that want less wait for their parent the same way. Walked across the
island and back at 56 m/s: 3,997 steps, **0 holes and never two levels drawn at
once**, 0.04 ms per step on average and 4.8 ms at worst. Building is capped at
2.5 ms a step, nearest first, and at least one patch is always built.

**Skirts close the seams.** Where a coarse patch meets a fine one, the coarse
edge is a straight line between its vertices and the fine one follows every
sample, and the slit between them would show the sky. Each edge hangs a strip
straight down to cover it, twice as deep as the worst edge error at any level,
plus half a metre — 25 m on the steepest mountain edges. The strip copies the
colour and normal of the edge above it, so what shows through a slit looks like
the ground beside it. Each edge picks its winding at run time from Babylon's
rule; all 44,032 strip faces at spawn were checked to face outward.

**Normals come from the patch's own spacing, colour from the fine grid.** A
coarse patch lit by 4 m normals shows the tilt of ground it no longer draws,
and distant hills come out blotched. Steepness decides where rock shows, and
read from the fine grid it paints every vertex the same at every level, so a
patch changing level does not change colour.

### Hills, mountains and snow

Hills are layered noise with each layer at 0.42 of the one before, not 0.5.
At 0.5 every layer adds the same amount of slope as the last, because its
height halves exactly as its wavelength does, and four layers would be too
steep to walk up. Dips are flattened to under a metre: the first version let
a third of their depth through and sank a third of the island under the sea.

Mountains are ridged noise — `1 - |n|`, squared — which turns every zero
crossing of smooth noise into a crest. **Four layers, not five**: the fifth has
a wavelength of 17 m, which the 4 m grid samples four times, and four samples
of a sharp crest is a row of spikes. One pass of smoothing over ground above
40 m takes the last teeth off the ridgelines.

Colour is per vertex on one material: seabed, sand, meadow, upland, snow by
height, and rock wherever it is steeper than about 38 degrees. Snow thins on
steep faces but does not vanish from them — seen from a valley a mountain is
almost all steep face, and snow only on its ledges read as no snow at all.

### Ground textures

Within 150 m the ground is photographed, not painted
(`src/world/terrain/groundDetail/`). Four CC0 scans from Poly Haven — short
grass on soil, a stony dirt track, sand, a rock face — are prepared in Blender
by `tools/blender/build_ground_textures.py` into two strips, one square per
surface: colour (1.8 MB) and relief (1.8 MB), WebP.

- **The colour is a ratio, not a picture.** Each texel says how much lighter
  or darker it is than its surroundings, and that multiplies the vertex colour.
  The island's palette never changes, the seasons and the snow still own it,
  and a far texel averages to exactly 1: the far ground is the colour it was.
- **Which surface lies where follows the colour's own rules.** Every vertex
  carries four shares — meadow, road, sand, rock — from the same shore line,
  steepness and road cover that paint it (`terrainSurface`, `terrainColour`).
- **On High, the higher texel wins where surfaces meet**: sand fills the
  cracks in rock and grass grows out of the low places in a road, instead of
  the two fading through each other. The scans' bumps tilt the light, and snow
  deeper than 20 cm buries them.
- **Past 150 m nothing is read.** Seen from a valley, a 7 m tile of rock is a
  few texels, and a mountainside of them is a regular grid. The detail fades
  out from 50 m, and the far ground costs nothing.
- **One texture array per strip**, so the ground's material takes two samplers,
  not eight; WebGL2 promises sixteen and the shadows, clouds and shade hold most.

**Babylon's WebGPU engine mipmaps only the first layer of a texture array.**
The rest were left empty, and every far surface but the meadow drew black.
On WebGPU the levels are built on the CPU (`halveLayers`) and written over the
top; WebGL builds all layers itself. Decoding and averaging both strips took
2.8 s on the main thread, so both happen in a worker (`groundStrip.worker.ts`):
0.2 s a strip, the bytes identical on every level.

The strips are fetched only when a quality needs them. At the start the
loading screen waits for them, so the first frame has them; changed in the
menu later, the ground is drawn plain until they arrive. Babylon keeps drawing the
old shader while the new one compiles, so the ground never blinks out.

### Grass blades each have their own shade

`GrassTintPlugin` hashes a shade from where each blade's root stands, in the
vertex shader: lighter and darker blades, one in seven dry and straw-coloured,
and patches some thirty metres across that run lusher or drier. It is worked
out from the instance's own place, so it costs no upload and a blade keeps its
shade as the patch moves with the player.

## Render distance and streaming

**World → Render distance**, 300 m to 1200 m. The default, 1200 m, is exactly
the view the island had before it was a setting. It moves the fog, and the fog
is what hides everything past it — so past it, nothing is kept.

The camera's far plane stays at 1400 m whatever the setting. Depth precision is
decided by the ratio of far to near plane, and the sun and moon hang 1,390 m
out; a far plane pulled in to 300 m would cut them off.

`WorldStreaming` keeps it all in step, once per simulation step:

| Thing  | Near the player    | Further off                                      | Past the render distance |
| ------ | ------------------ | ------------------------------------------------ | ------------------------ |
| Ground | full detail        | coarser patches                                  | not built                |
| Stones | built within 250 m | thrown away past 280 m                           | —                        |
| Trees  | meshes within 60 m | a picture of each tree                           | plots forgotten          |
| Houses | everything         | bolts and bars hidden past 40 m, trim past 150 m | switched off             |

**What remembers something is hidden, never thrown away.** A tree will one day
lose a branch; a door can be left open or barred. Switched off, a house is not
drawn, not in the shadow map and not collided with, but walk back and the door
is still open — tested. **What remembers nothing is rebuilt**: ground and stones
come back identical from the same numbers.

| Measured, same scene and view    | Before  | After, 1200 m | After, 300 m |
| -------------------------------- | ------- | ------------- | ------------ |
| Meshes drawn, mountain facing S  | 861     | 195           | 27           |
| Triangles, mountain facing S     | 335k    | 127k          | 29k          |
| CPU per frame, mountain facing S | 11.9 ms | 2.2 ms        | 0.5 ms       |
| Meshes drawn, spawn facing S     | 260     | 113           | 61           |
| Meshes in the scene              | 2,150   | 1,298         | 1,156        |
| Colliders switched on            | 806     | 329           | 269          |
| Draw calls at spawn, in browser  | 1,552   | 1,259         | —            |

CPU per frame is Babylon's own work before the GPU sees anything, measured
headless. The stones were most of it: 247 separate draws from the mountain.

**Stones are never late.** Driven through sixty stones at 60 m/s — faster than
the top travel speed — over 54,163 steps, not once was a stone within reach of
the player still unbuilt. Eight are built a step, nearest first, 0.15 ms each.

Two traps this uncovered:

- **Babylon's picking ignores `isEnabled` when you give it a filter.** Every
  pick here has one, so a hidden house could still stop a ledge ray the player
  would walk straight through. Both ray filters now check it too.
- **The god-ray pass searches its skip list for every mesh, every frame.**
  Stones are added as they are built and taken off as they are thrown away
  (`forgetExcluded`); left on, the list would grow for as long as you played.

## Models from Blender

Every object made in Blender reaches the game the same way. The barrels by the
houses are the first, and they prove the whole path.

1. A script in `tools/blender/` builds the object in code, at three detail
   levels, and bakes its textures from a CC0 scan.
2. It exports one GLB with all three levels, compressed with meshopt
   (`EXT_meshopt_compression`), and WebP textures, into `public/models/`.
3. The game reads the GLB itself (`src/world/models/loadModel.ts`) and
   decompresses it with the meshopt decoder that ships inside Babylon's
   package. Nothing is fetched from Babylon's servers.
4. `ModelInstances` draws every copy of the model as thin instances, one mesh
   per level. A model costs at most one draw call per level, however many
   copies there are.
5. Each step every copy gets the level its distance needs. The GPU hears about
   it only when a copy changes level.

### Why not Babylon's glTF loader

It works, but it adds about 270 KB, gzipped, to what every player downloads:
1,076 KB raw to the core bundle and a 112 KB loader chunk. The game's own
reader is about 140 lines, because it reads only what `bake_model.py` writes: no
node transforms, no materials, no animation. It refuses anything else with an
error rather than drawing it wrong.

### Turning glTF into this game's world

- **Mirror Z.** glTF is right-handed and the game is not. Mirroring also turns
  the triangles' winding the way Babylon wants.
- **Load textures with `invertY: false`.** glTF's texture rows run top down.
- **The normal map needs `invertNormalMapX = true`.** Checked by the light, not
  by eye: lit from the right, each groove's bright side must be on its left.

### Detail by distance, and by setting

| Level | Triangles | Drawn out to, on High |
| ----- | --------- | --------------------- |
| near  | 1,650     | 10 m                  |
| mid   | 180       | 35 m                  |
| far   | 38        | 150 m                 |

Past 150 m a barrel is not drawn. The distances come from screen size: at
10 m a barrel is 69 pixels tall at 1080p, and the near level's hoops are what
the mid level lacks. At 35 m the mid level's flat sides cut 8 mm into the
outline; the far level cuts 26 mm and stands 20 pixels tall.

**Model detail** multiplies every distance: High 1, Medium 0.6, Low 0.35. On
Low the relief texture is not used, and never downloaded. A copy keeps its
level 10% past the line, so one standing on it does not flicker.

At 8.6 m, near and mid differ in 110 pixels of the 7,440 a barrel covers,
along the hoops and the rim. Nothing beside the barrels changes. At 35 m, mid
and far are identical pixel for pixel.

### A trap: an empty thin-instance mesh is drawn once anyway

With `thinInstanceCount = 0`, Babylon treats the mesh as a normal mesh and
draws it once, at the origin. A level nobody is near is therefore disabled,
not emptied (`ModelInstances.redraw`).

**With a colour for each instance it is worse.** The loading screen makes every
mesh ready, switched off or not. A mesh with `instanceColor` and a count of 0 then
asks for a shader that reads the colour but has no instances, and that shader does
not compile. It put an error in the console at every start, and the first evening's
window glow and the first broken square each built their real shader while playing.
Those meshes keep a count of 1 while they are switched off (`WindowGlow`,
`Wildflowers`, `CropBatch`, `TilledGround`).

### Barrels

- **Where** (`barrelPlaces.ts`): by every house, seeded from its name, so the
  village is the same in every game. One barrel, a pair, or a barrel with
  small kegs, in a corner of the door's wall; a third of houses get a second
  group on a side wall. Never on the chimney's wall.
- **Never by an opening.** A group stops 35 cm short of a door, and 15 cm short
  of a window's open shutter. A barrel under a window gave a step up to the
  shutter's lower edge, which held a jumping player in mid-air. A wall with no
  room tries its other corner, then the next wall.
- **What stops the player** is an invisible eight-sided block per barrel, one
  merged mesh per settlement, with no material. Its back is square and reaches
  the wall. A round back left a crease the solver pushed the player into, 17
  cm deep into the barrel.
- **The blocks and the grass blockers exist from the start.** The model arrives
  after the world is built, and the game does not wait for it. If it never
  arrives, the blocks are removed too, so nobody bumps into a barrel they
  cannot see.
- Snow and frost lie on their tops; the lanterns light them at night.

45 barrels stand on the island, 17 of them in the village.

### What the barrels cost

| What                        | Cost                                                       |
| --------------------------- | ---------------------------------------------------------- |
| Download, files             | 109 KB: model 31 KB, colour 46 KB, relief 32 KB (Low: 77)  |
| Download, code              | 9 KB gzipped, mostly the meshopt decoder                   |
| Video memory                | 5.6 MB: two 512 x 1024 textures with mipmaps (Low: 2.8 MB) |
| Draw calls a frame          | High +9, Low +4: each level drawn, in the view and shadows |
| Triangles, from the street  | High about 7,500, Medium about 2,200                       |
| Frame time, WebGPU at 1080p | 9.42 ms without, 9.33 ms with: inside the noise            |
| Frame time, WebGL2 at 1080p | 14.53 ms without, 14.35 ms with: inside the noise          |

Frame times are four alternating rounds each. Draw calls were measured with
the first layout of 65 barrels, so they are an upper bound for 45.

## Loading

The game opens behind a loading screen: a brass dial onto a village by the
sea while one day passes, the game's name, the stage, a bar, and one key from
the controls as a tip. It is plain HTML in `index.html` with its own
stylesheet (`src/ui/loading.css`), so it is drawn at the first paint, before
any script has loaded. Its parts move by CSS on `transform` and `opacity`
only, which the browser runs off the main thread: through a 2 s script block
it still drew a frame every 16 ms.

It stays until the first minutes of play need nothing more
(`src/game/openWhenReady.ts`):

1. the world is built, naming each part as it goes (`loadingStages.ts`);
2. the ground's textures, the barrels and the clouds have arrived;
3. the loop starts, every material compiles, and the view is drawn four ways
   round with the sun's shafts on and off. In the same frames the mini-map draws
   the whole world and the fire's shadow map draws a house: both are small pictures
   with shaders of their own, which the first house used to stop for;
4. the graphics card has finished building its shaders (one pixel read back:
   a drawn frame does not wait for them).

### Measured before and after

On this machine (NVIDIA RTX 40-series, WebGPU, 1600 × 900, dev server):

|                                       | Before                                             | After                                 |
| ------------------------------------- | -------------------------------------------------- | ------------------------------------- |
| Ground textures decoded and mipmapped | 2.8 s on the main thread, after the menu was up    | 0.2 s each in a worker                |
| Shaders built for the opening view    | about 2 s frozen, after the menu was up            | behind the loading screen             |
| Shaders built by the first Resume     | 13                                                 | 1 (the moon's disc)                   |
| Shaders built by turning round once   | not measured                                       | 0                                     |
| Page answers a click                  | after about 6.8 s, though the menu showed at 2.6 s | when the screen goes, at 7.4 to 8.5 s |

The production build showed the screen at 0.1 s and opened at 9.0 s, with
106 shaders built behind it and nothing in the console.

Every material of its own is paid for here, on a player's first visit. Measured on the
production build with the processor held under its normal speed, so read the difference:

|                                             | Shaders built | First visit | Later visits |
| ------------------------------------------- | ------------- | ----------- | ------------ |
| Before the villager, roof snow, ice, warmth | 119           | 22.1 s      | 10.8 s       |
| With them                                   | not counted   | 27.5 s      | —            |
| And with the forests                        | 144           | 29.4 s      | 13.1 s       |

Later visits are short because Chrome keeps the shaders it has built.

The menu used to show the world wrong until the first step: the mini-map
over the island's middle, no clouds, hearths unlit, no smoke, near trees
casting no shadow. `showOpeningWorld` now does what that step would, and
flames and smoke start already burning (`preWarmCycles`).

### What it cannot hide

While the graphics card builds shaders, the browser's graphics process
draws nothing else, the loading screen included: about 4 s here, under
"Compiling shaders". No page can draw through that. Babylon 9 has a way to
build pipelines in the background (`preWarmPipeline`, internal and used by
nothing in Babylon itself); it is the next thing to try.

### Adding something that loads later

Give it a promise that settles once it is in, or has failed, and add it to
the arrivals in `openWhenReady`. Without it the first frame is drawn without
it, and every material it touches builds its shaders twice. Anything the
first step changes on screen belongs in `showOpeningWorld`.

## Frame rate

The target is **60 frames a second: 16.7 ms a frame**. Faster screens still get
more frames, smoothed as below.

### Measured before and after

Measured in headless Chrome with Babylon's own draw-call counter, pass by
pass. The test machine draws in software, so it cannot say how fast a real GPU
is; draw calls and bytes sent are the same on any machine.

|                                              | Before  | After  |
| -------------------------------------------- | ------- | ------ |
| Draw calls, walking the same route, 10:00    | 1,008   | 461    |
| Draw calls, the opening view behind the menu | 1,229   | 798    |
| Grass sent to the GPU, 400 m at a sprint     | 42.3 GB | 694 MB |
| Slowest grass step on the test machine       | 11 s    | 9.7 ms |

After, by view: 639 draw calls looking at the sun with every effect running,
574 looking away from it, 442 at night.

JavaScript allocation stayed at about 0.2 MB a second, so garbage collection
was never a stutter source.

Ground textures, measured on a real GPU at 2560 x 1440, WebGPU, headless Chrome
with vsync off, looking down at the village meadow (most of the screen
textured), two runs each:

| Ground detail | Frame         |
| ------------- | ------------- |
| Off           | 5.55, 5.30 ms |
| Low           | 5.42, 5.12 ms |
| High          | 5.50, 5.37 ms |

The difference is inside the noise on that card. A weaker one will pay more:
High reads two textures a pixel where one surface lies, up to eight where four
meet, and nothing past 150 m. The textures hold 43 MB of video memory on High,
21 MB on Low, none on Off.

### Smooth between steps

The world moves 60 times a second and the screen may draw 144. Drawn at the
last step, the view stood still for some frames and jumped for others — judder
that reads as an unsteady frame rate even at 60 Hz, whenever a frame arrives a
millisecond early or late. `GameRuntime.setFrameUpdate` runs once per drawn
frame, after the steps: the camera is placed between the last two steps by
how far the clock has got to the next (`SmoothedEye`), and the mouse turns the
view there, not in the step. The price is that the view is up to one step,
17 ms, behind the world — the standard trade from Glenn Fiedler's "Fix Your
Timestep!".

### Auto resolution

`AutoResolution` renders fewer pixels while frames run slow: it steps to 90, 80
and 70% of the menu's Render resolution, never above it, judging a second's
average at a time. Down after a second slower than 18 ms a frame; back up after
three seconds faster than 13.5 ms. Each change resizes every screen-sized
target and the clouds lose their blending, so the second after a change is not
judged and changes are always 2 s apart. It is made before anything of a frame is
drawn: after it, WebGPU threw that frame away each time ("Destroyed texture used in a
submit").

A slow frame is not always the GPU's. If a step down does not make frames at
least 5% faster, the time is going on the CPU and fewer pixels only blur the
picture: it steps back up and waits 15 s before trying again, doubling each
time up to 5 minutes. The stats panel shows the share being drawn. Tested
against three simulated machines: GPU-bound settles at 70%, CPU-bound ends at
full size after 10 changes in 5 minutes, and a fast one never changes.

**A 60 Hz screen never draws faster than 16.7 ms**, so 13.5 ms was never reached there and
a resolution once lowered stayed low for good. So after 20 seconds of holding 60 it tries
a step up. If that proves too much within 10 seconds, the next try waits twice as long, up
to 320 seconds. Simulated at 60 Hz: heavy for 30 seconds and then easy, it is back at 100%
after 75 seconds, where it used to stay at 90%. Always a little too heavy, it spends 13
seconds of 20 minutes on tries.

### The Performance switches

A profile of the village street (WebGPU) says where a frame goes: about 80% is JavaScript
preparing draw calls, not the graphics card. The main view is 42%, the shadow map 21 to
25%, and choosing which meshes are in view 12%. The switches in the menu's Performance
section each take something off that.

Measured at 1920 x 1080 in the village street, each switch against none, right after each
other. A laptop changes its own speed, so differences under about 5% are noise.

| Switch              | RTX 4050, WebGPU | Intel UHD, WebGL |
| ------------------- | ---------------- | ---------------- |
| Fast drawing        | 17 to 19%        | no effect        |
| Skip unseen shadows | 12 to 18%        | 20%              |
| Simpler far houses  | 7 to 15%         | 13%              |
| Slower mini-map     | 1 to 3%          | 3 to 5%          |
| 2D mini-map         | none found       | 5%               |
| Thinner grass       | 2%, or nothing   | 2%               |
| All of them         | 29 to 34%        | 32%              |

In an open meadow the Intel chip gained more from thinner grass (12%) and nothing from the
houses.

**The first two are on because they change no pixel.** With them on and off, 19 scenes in
WebGPU and 12 in WebGL were compared pixel by pixel: rain, snow, night, storm, forest,
indoors, swimming and flight. No WebGPU pixel differed, and no WebGL one by more than 1 in 255.

**Steady frames** matters on fast screens only. On a 165 Hz screen, frames came one or two
refreshes apart, three to one. With it on, all but one of 656 came exactly two apart: 82
frames a second instead of about 130, but even.

### Passes that run only when they show something

| Pass                | Draw calls | Runs                                          |
| ------------------- | ---------- | --------------------------------------------- |
| Main view           | about 390  | every frame                                   |
| Sky shadow map      | about 135  | while the sun or the moon lights the land     |
| Far shadow cascades | about 500  | Far only, in place of the one above           |
| Fire shadow map     | about 114  | only inside the house whose fire is lit       |
| Mountain shade      | none       | a worker, about every 2 s while the sun moves |
| Halo (glow layer)   | about 150  | view only, sun or moon up and near the screen |
| God rays' occlusion | about 130  | sun up and near the screen                    |
| Mini-map picture    | about 55   | 20 times a second, 8 if chosen, none in 2D    |
| Rain and snow       | 1 to 3     | only while something falls                    |
| Wildflowers         | 1          | spring and summer, within 25 m                |
| Falling leaves      | 1          | autumn, near a tree                           |
| Forests             | up to 33   | near a forest; up to 8 in each shadow map     |

`scene.skipPointerMovePicking` is on: Babylon otherwise casts a ray into the
scene on every mouse move, up to a thousand a second with a gaming mouse, and
nothing here uses it.

### Not done yet

- **Snapshot rendering.** Babylon can also keep a whole WebGPU frame, but that needs a
  scene whose meshes do not change, and this one streams.
- **Shutters as thin instances.** 78 of the main view's draws near the village
  are shutter leaves, each its own mesh.
- **Grass lean on the GPU.** Bent blades are still sent every step while
  walking, about 14 MB a second; a shader could bend them from the player's
  recent path with nothing sent at all.

## Water and the edge of the world

The sea is a see-through disc to the horizon that follows the eye, with a dark
floor under it. The floor has to exist: the terrain stops at the edge of its
grid, and see-through water over nothing shows the sky.

### Waves

**The sea is ten waves added together** (`src/world/water/`), 3 to 118 m long.
Each is a Gerstner wave: water goes round in circles as it passes, which gives
sharp crests and wide troughs. The wind sets their size, by the
Pierson-Moskowitz formula for real seas, and a storm's wind counts half as
much again. The height is the usual one: the mean of the highest third, from
trough to crest.

| Weather             | Height, mean over a year | Highest |
| ------------------- | ------------------------ | ------- |
| Fog                 | 0.1 m                    | 0.3 m   |
| Clear, cloudy, rain | 0.4 m                    | 1.9 m   |
| Downpour            | 1.0 m                    | 3.3 m   |
| Thunderstorm        | 5.6 m                    | 7.0 m   |
| A year as it comes  | 0.15 m, the middle value | 7.0 m   |

It comes up a little before a storm and dies down after it, over about 75 real
seconds. **It is a function of the date**, like the weather, so nothing is saved.

**No storm reaches the land.** A wave stands no higher over still water than
0.42 of the depth under it, which is roughly where real waves break. Only a
wash of 3 to 17 cm goes up and down the beach.

**The swimmer floats on the water that is drawn.** The shader and `SeaWaves`
work out the same sum. Floating for 9 s in a 7 m sea, the water under the body
moved 4.7 m, and the eyes stayed 18 to 26 cm above it.

### Rings, wakes and splashes

The 24 m of water round the player is a small simulation (`RipplePool`): 160 ×
160 cells of the wave equation. The body pushes it, so a walk leaves a wake, a
jump sends out rings, and both bounce off a river's banks. Falls, wading feet
and swimming arms also throw drops and foam. It works the same in rivers and
the sea, and sleeps when the water is still.

| Cost, RTX 4050, 1902 × 984, WebGPU | Flat sea | Moving sea |
| ---------------------------------- | -------- | ---------- |
| On the beach, clear                | 1.36 ms  | 1.80 ms    |
| Swimming, clear                    | 1.20 ms  | 1.54 ms    |
| On the beach, storm                | 2.19 ms  | 2.45 ms    |
| Swimming, storm                    | 1.86 ms  | 2.19 ms    |

Those are whole frames with the frame limit off. The simulation takes 0.2 ms a
step and 0.3 ms a frame, only while the water moves. Falling in and diving
built no new pipelines.

**Rain in the open sea falls on past the surface** (`CatchMap`), where the waves
hide it, and its rings are made in the pool. Rings laid at the still level hung
in the air over every trough.

### Depths

| Depth                         | What happens                               |
| ----------------------------- | ------------------------------------------ |
| Up to 1.1 m                   | you wade, down to 40% of walking speed     |
| Over 1.2 m                    | you swim (see "Swimming" below)            |
| 100 m short of the grid's end | you are put back on the beach, facing land |

A flier is turned back by a wind before that (see "Flying on the broom").

**Wade 25 m, then swim.** The shelf runs 25 m out from every beach, never
deeper than 1.05 m. Over the next 50 m the seabed drops to 21.5 m under the
surface (`coastProfile`).

**The edge of the world is the end of its ground, not a distance from land**
(`WorldEdge`, from `grid.extent`). It used to turn the player round 60 m from
any coast, from before there was swimming. That closed the water between two
islands: nobody could reach the island in the middle of the Sound, and nobody
ever swam in the sea. Today's island has at least 326 m of open sea to swim
in, and the whole Sound is open on the Crescent.

Swum with the real controller, at 3 m/s, from the mainland to the island in
the middle of the Sound: 2,072 to 2,736 m of water depending on the side,
**11.5 to 15 minutes**, never put back. The travel speed setting multiplies it.
At 1,600 points round each world's edge the sea is over 20 m deep.

**You are put back on the nearest beach**: the walk goes up the slope of the
distance to the coast, in steps no longer than 50 m. Walking back towards the
middle of the map, as it once did, would carry a swimmer in the Crescent's
Sound across the whole bay.

### Swimming

Deep water is the sea past its 25 m shelf, and the rivers: 2.3 m in the middle
of a full-width channel.

| Keys in deep water | What the body does                                |
| ------------------ | ------------------------------------------------- |
| W A S D            | swims where you look, 3 m/s, up and down included |
| Space              | rises at 2.5 m/s, whatever the look               |
| Shift              | dives at 2.5 m/s, whatever the look               |
| None               | drifts up at 0.5 m/s, then floats, eyes 22 cm out |

With Space or Shift held, W only steers: look at the bed, hold Space, and you
still rise. **Shift dives, not Ctrl**: Ctrl+W closes the browser tab, and no
page can stop it outside fullscreen with the Keyboard Lock API. A Shift held
from before the swim does not dive until it is let go, so running into a
river keeps you at the surface.

Before swimming, deep water was a wall. Moving deeper than 1.2 m was refused,
and a player who jumped into the middle of a river stood on the bed with
their eyes under water. Measured in the middle of the Westwater, holding W:

| Holding W from the middle | Old code                   | Swimming                |
| ------------------------- | -------------------------- | ----------------------- |
| Along the river, 3 s      | 0.0 m, eyes 0.56 m under   | 8.5 m, floating         |
| To the bank, 7 s          | 21.3 m at 40% wading speed | 26.5 m, out on the bank |

**In the sea a shell of murk stands round the eye** (`createMurkShell`), 20 m
out, past where the murk is complete. The sky takes no fog, so its clouds
showed through the see-through surface from 15 m down, and a bright line of it
at the horizon. The shell wears the sea floor's material, so a dive builds
no new shader (0, measured on WebGL).

**Everything else under water is numbers only** (`UnderwaterFog`). The fog's start, end and
colour change for the view's draw and go back after it: 14 m of sight,
green-blue from the air's own haze, darker 5% a metre down. The sea draws both
faces, decided at load. Measured on a second round of dives, after everything
had been seen once, on WebGPU and on WebGL2: **0 new pipelines or shader
programs** going in or coming out, and no frame over 36 ms.

## Rivers

Three rivers, each coming out of a cave at the foot of a mountain and running
to the sea. Their courses are drawn by hand, as a handful of points each, then
curved through with Catmull-Rom and swung gently side to side. Rolling water
downhill would find its own way — and might find it through a hamlet, or
strand half the island.

|                |                                                                                      |
| -------------- | ------------------------------------------------------------------------------------ |
| Channel        | 8 m wide at the spring, 20 m at the mouth; 0.9 m deep at the spring, 2.3 m past 60 m |
| Fords          | 0.6 m deep over 20 m of river; wade straight across                                  |
| Bridges        | plank deck, railings, 0.7 m clear of the water                                       |
| Crossings      | 5 fords and 3 bridges, plus the shallow water by each spring                         |
| Steepest water | 7 degrees, on every river                                                            |

### Where the water level comes from

**Water cannot flow uphill.** A river's level is the lowest ground met so far
on the way down from its spring. Where it meets a rise it cuts through at the
level it already reached, which is how a gorge forms.

**It is the lowest ground across the whole width of the water**, 5 m past each
bank, not just under the middle. Measured down the centre line, a river
crossing a slope stood higher than its own downhill bank, and the water sheet
floated over the grass beside it.

**The water may fall at most 7 degrees.** Working back up from the sea, the
level can only climb so fast; where the ground rises faster the river stays
low and cuts in, the way a stream wears a gully. Without it the southern river
left its spring down a 43-degree sheet of water.

Each river is planned before any ground exists, and every tile of ground is
grown already cut — channel, bank, and a valley either side. A river **only
ever lowers the ground**. A river that raised it
would build a dyke across every dip it crossed.

### The water's edge

The grid is 4 m across, and the triangle joining a deep sample in the bed to a
high one on the bank dips below the water just beyond the channel — up to
70 cm, measured. A water sheet that ends at the channel edge hangs in the air
there. So **each edge of the sheet steps outward until it meets ground above the
water**, and tucks under a real bank. Checked on every vertex of every river:
none hangs.

**The water level between grid points is blended, not taken from the nearest
one.** A river falls towards the sea, and stepping from one sample to the next
raised the level by up to half a metre at once. Near a shallow spring that
pushed "how deep is it here" over the wading limit for a single step, and
stopped the player dead in the middle of the stream, 12 m short of the cave.

### Springs

A height map holds one height per point, and a cave is a roof over a floor —
two heights at once — so the ground cannot make one. Each spring is built the
way games do it: separate rock set into the hillside.

- **A hill** is raised behind the spring, with a soft join to the slope so no
  crease runs down its side. It only ever raises, so a spring already set into
  a mountainside gets almost nothing.
- **Two rock pillars, a slab across them, and stones at their feet.** Each is a
  closed rock — a sphere pushed out to a rounded box and roughened with noise —
  so nothing about it can be seen through. Each stands on the lowest ground
  under it, not the ground under its middle, or it hangs over the slope.
- **Darkness behind**: an unlit black block filling the channel, so the water
  runs into it and is simply not seen again. It is solid, because walking in
  would show the inside of a black box.
- **The channel runs 8 m on into the hill**, level with the mouth, so the water
  goes on into the dark instead of stopping at the arch in a hard edge.

**A spring has to sit on level ground at the foot of its mountain.** High on a
flank, its first hundred metres ran downhill as a tilted sheet; on ground that
tilts across the stream, one bank rose beside the opening and the arch ended
up at the bottom of a trench. Each course starts where the ground is level
from bank to bank.

Crossings are placed along each river **on land**, source to where it meets the
sea. Measured along the whole drawn course, which runs on out past the beach,
a ford "70% along" landed in the open sea.

A bridge is boxes, like a house: level deck, plumb railing, nothing for the
solver to slide anyone down. It is built along x at the origin and then
turned — merged meshes come back with their world matrix frozen, so it is
thawed to be placed and frozen again after, or the turn is silently ignored.

## Roads

**Every settlement is joined to every other by road**: one out of the village
to each of the five hamlets, and a ring joining each hamlet to its neighbour.
10.3 km of road in 715 short runs, because a road here is a curve, not a line.

### They are found over the land, not ruled across the map

Each road is the **cheapest walk** between two places over a 16 m cost grid
(`roadCountry`, `routeOverLand`), where cheap means level and low. The grid
covers the settlements and 1,200 m round them (`ROAD_MARGIN`), which on
today's island is the whole height grid:

| What a road is charged for   | How much                                 |
| ---------------------------- | ---------------------------------------- |
| Climbing                     | by the square of the grade, hard past 9% |
| A cliff, over 32%            | twelve times over                        |
| Being high up                | by the square of the height, from 45 m   |
| Running along a riverbank    | two and a half times                     |
| Water away from a bridge     | closed to it                             |
| The ground a house stands on | closed to it                             |

So a road takes the long way round a hill rather than the short way over it.
Measured over every road: **median grade 0.6 degrees, nothing over 20
degrees, 0.8% over 10**, and the median height along a road is 0.9 m above
the sea on an island that rises past 200 m. Every road keeps out of the water
except on a bridge, and none passes through a house.

The staircase the route finder leaves is straightened (Douglas-Peucker, 7 m)
and rounded through a Catmull-Rom curve, which passes **through** its points
rather than near them — a road that misses the bridge it was routed to is
worse than a straight one. 451 of the 715 joins bend by more than 3 degrees.

**A river narrower than a square can hide between two dry samples.** Each
square is asked about water at nine places, not one, or a road steps straight
over a stream; and a rounded corner is checked along its whole length before
it is accepted, falling back to the unrounded corners if it dips into water.

Finding all ten roads costs about 70 ms, once, while the terrain is built.

A road is **not geometry**. It is painted into the ground's own vertex colours
as each patch is built (`roadShareAt` in `terrainColour`), so it costs nothing
to draw and nothing per pixel, and it follows every rise and dip of the land
exactly. Grass is kept off it the way it is kept off a wall, thinning at the
edges (`roadGrassBlockers`).

|                                  | Metres                             |
| -------------------------------- | ---------------------------------- |
| Half width of a country road     | 2.3, fading to grass over 1.4 more |
| Half width of the village street | 6                                  |

**Roads leave the village at the two ends of its street**, never from the
middle of it, and meet a hamlet just outside the ring its cottages stand in,
at the gap nearest the way the road comes from.

**Nothing is scattered into a road.** Trees ask `awayFromRoad` how far they
stand from the nearest road's edge; stones and dens ask `nearRoad`, the same
answer, from the few segments in the squares round the place instead of
all 805. All are placed after the roads so there is
something to ask: a trunk keeps 2.5 m off the edge, a stone 1 m clear of its
own reach, a den 30 m. The wood is therefore worked
out on the first ask (`treePlacements()`) rather than when its file loads,
because the roads are found while the terrain is built. Before this, five of
the forty-four trees and eight of the four hundred and twenty stones stood in
a road.

## The look of the menus

**Parchment and walnut.** The pause menu, the bar and the bag share one
palette, held as colour tokens on `.overlay` (`--parchment`, `--walnut`,
`--ink`, `--brass` and their shades): cream parchment, walnut frames, brown
ink, brass for whatever is chosen. Change a colour there, once. Headings are
set in the system's book serif — Iowan Old Style, Palatino or Georgia, which
every desktop already has — so there is no web font to download.

**The bag is a satchel beside a figure.** You, from behind as you are in the
game, with the left-hand and belt slots placed on the body where those things
really are; from behind, so your left is on the left of the picture. The
satchel is oiled leather with stitched pockets and a brass buckle.

## Wild boars, and the sword

**Six dens across the wild country**, scattered from a seeded stream so they
are in the same places every load and marked on the world map: each at least
120 m past a settlement's own ground, 30 m off any road, on dry, gentle, inland
ground. Each keeps two to four boars that root and wander within 34 m of it.
On the Crescent about eighty more lie past today's island, as many to the
square kilometre of wild land; see
[Stones, dens, snow and names on the new land](#stones-dens-snow-and-names-on-the-new-land).

**The easiest enemy, by design.** A calm boar backs away if you come within
9 m and stops at 15. Cut it and it turns and charges at 6.4 m/s; a charge that
lands sends it back a few paces before it comes again, so a fight is about
timing. Below 30 % of its health it runs. It will not follow you into water
deeper than 20 cm, nor up a slope steeper than about 24 degrees. It goes round
a forest's trunks, so a tree is a thing to stand behind.

|                 |                                                                    |
| --------------- | ------------------------------------------------------------------ |
| A boar's health | 60: three cuts                                                     |
| A sword cut     | 25, within 3.1 m and 55 degrees either side of where you look      |
| A charge        | 25 of your 100, and throws you back                                |
| Healing         | none for 5 s after a blow, then 4 a second                         |
| At nothing      | you black out and wake in the village at 08:00, keeping everything |
| A killed boar   | back at its den at 06:00 the next day                              |

**The sword swings on the left mouse button**, once each half second at most,
and bites once per swing — on the step it crosses the middle of its arc, in
simulation seconds, so a slow frame cannot skip the hit and pausing holds a
swing where it is. The cut is worked out by distance and bearing, not by
picking meshes: nothing about a boar is pickable.

**Forty boars cost three draw calls.** A boar is a body, a leg drawn four
times and a pair of tusks, each a thin-instance template; the buffers are made
once at full size and updated in place each step. Only boars within 220 m of
the player move or are drawn.

**A blow throws you through the air, not along the ground.** On the ground
your legs set your speed every step and would cancel a shove at once, so a
charge lifts you a little with the speed; the move still goes through the
collision solver, so a blow cannot put you inside a wall.

**What the save keeps:** which boars are dead and when, so a den you cleared
is still empty when you come back the same evening. Where a living boar
wanders is not kept. The Crescent's far dens come a few seconds after the save
is read, so `Boars` holds a death for a boar not there yet and lays it down
when its den arrives; saved before then, the death is written back unchanged. A save from before the sword gets the sword, in the first
free slot, without anything the player arranged being moved.

## The first villager

Jost Harke, the woodcutter, lives in the small cottage at the west end of the
street (`src/world/people/`, with a guide of its own). His name is a placeholder.

He gets up about sunrise, sees to his fire, and splits wood in the yard beside his house
until eleven. He eats at home, takes wood to the bakehouse at two, and sits on his
bench from six until dark if the evening is warm. Then he sits by his fire, bars his
door and sleeps. Rain, storm, deep snow and great cold keep him in. The axe is heard
75 m off.

- He goes through his door, shuts it behind him, and lifts and drops its bar.
- He stops for you if you stand in his way. If you put out his fire, he lights it again.
- `E` speaks with him: a greeting, a word about his work, and tomorrow's weather, which he
  gets right.

**Nothing about him is saved.** Where he is follows from the hour and the weather, so
a jump of the clock or a load finds him where he should be. Checked by running him
through whole days in summer, winter and rain, 70,000 steps: no step through a wall or
a shut door, and none longer than 6 cm.

His body is 21,000 triangles near you, 7,000 across the street and 1,900 down the road, in
two draw calls. One step of his day takes about 0.1 ms.

**What is missing:** he makes no sound when he walks, leaves no prints in the snow, wears the same
clothes in winter, does not mind a sword, and never blinks.

## Playing with a friend

One friend can visit your world. In the menu, **Online**:

1. Write your name. Press **Invite a friend to my world**, then **Copy**, and send the code.
2. Your friend opens the same version of the game, pastes the code in **Online** and presses
   **Join**. They get a reply code and send it back.
3. Paste the reply and press **Connect**.

The two games speak straight to each other over UDP. There is no game server. About twenty
places a second go each way, a few kilobytes. The friend is drawn 0.12 s late, which is what
makes their walk smooth on an uneven line.

You share the clock, the weather, the field, the fires, the doors and the shutters. Each has
their own bag, health, boars and dug snow. Only the host can move the clock or sleep the night
through. Time stands still for both while the host is in the menu.

**The guest's own game is safe.** It is saved as they join, and nothing is written during the
visit. Going home loads it again, with the bag they came with.

What was measured, on one computer with two windows (WebGPU, High):

| What                                         | Measured                  |
| -------------------------------------------- | ------------------------- |
| from Connect to playing                      | under 0.5 s               |
| the same with the reply pasted a minute late | 0.3 s                     |
| a middle frame alone, and with the friend    | 6.8 ms, 7.2 ms            |
| the friend's walk, off a steady line         | at most 5 cm              |
| the host's menu as the friend arrives        | stops once, for up to 1 s |

**What can stop it.** Each player learns the other's internet address: that is what a direct
connection is. Some mobile and company networks let no such connection in. Only a paid relay
server gets past those, and there is none. `src/online/README.md` has the rules for the code.

## Starting over

**Start over from the first day**, under the pause menu's buttons, wipes the
slot being played and loads the page again: the clock back to 1 March, the
field unbroken, the starting kit. Two clicks, because there is no undo — the
first only asks, and settles back after four seconds. Settings and the other
slots are kept.

The page is loaded again rather than every system being reset in place,
because almost everything is built from the clock and the save at boot and
none of it has a reset of its own. Writing the save is stopped first: the game
also saves when the page goes away, and a reload is the page going away, so
without the stop it writes itself straight back over the empty save.

## What you carry

**Eight slots on a bar, a bag behind it, and two places a thing is worn.** The
number keys choose a slot on the bar, Tab opens the bag, and dragging moves
anything anywhere. The off hand and the belt take only what is carried in the
left hand, which today means the lantern.

It is one flat array (`Inventory`), so every rule about moving a thing is the
same rule wherever it moves from and to. The bar, the bag, the hand and the
belt are ranges of it, not separate stores.

**Both hands are drawn.** A hoe in the right, a lantern in the left — or on the
belt, which still lights the ground and leaves the hand free. `L` finds the
lantern wherever it is — hand, bar or satchel — and hangs it on the belt;
pressed again, it comes up into the hand. The mouse wheel steps along the bar,
counting a notch per hundred pixels of travel and never more than one notch
per event, so a trackpad's flurry of tiny events does not race past every slot.

**The belt is worn at the waist.** It hangs from a frame that is parented to
the camera — so it is smoothed with everything else — and turned back every
drawn frame by exactly the camera's tilt and roll. It follows your body's turn
but not your head's: look down and it is below you, look up and it does not
swing up after your eyes. A lantern on the belt hangs from the same frame, at
the left hip. Held things are parented to the camera itself, so they inherit
the smoothing it already gets between simulation steps rather than having that
written twice.

They are drawn smaller than they are: at a 70-degree field of view a thing half
a metre from the eye fills a third of the screen, so a hoe at its true length
is a telegraph pole across the view. `handPlaces.ts` holds the cheat.

They are also kept off the god rays' occlusion pass. A hoe a handspan from the
lens would otherwise blot out the sun.

**A carried lantern is not a light of the scene.** A material takes four at most,
so it goes into `lampField` like every lantern in the village — one more lamp
the standard shader adds, moving with the player, hanging free with no wall to
stop it, and never giving way when the nearest thirty-two are chosen. It burns
with the same flicker and goes out at dawn with the rest.

**The broom takes both hands.** In flight nothing else is held or used, and the lantern
hangs from the broom's nose.

**Seeds and food stack; tools do not.** A bucket of water is a stack too, one for each
square it can still water. The starting kit is given once: what was given is in the
save, so seed that was sown or eaten does not come back.

## Breaking ground

**Farming starts with the soil.** With the hoe in hand, `E` breaks the square
you are aiming at, which is then drawn as worked earth and stays broken for
good. A crosshair marks the middle of the screen, and the square the hoe will
bite is marked on the ground before you swing — bright where it will break,
dim where it will not, with the reason underneath.

**The hoe reaches 1.5 m along the ground**, and where you look further than
that the target is pulled back to 1.5 m on the same bearing. Read strictly,
1.5 m would mean stooping: with the eye 1.6 m up, a point 1.5 m away on the
ground is 47 degrees below the horizon. So the look chooses the direction and
the reach chooses how far. Look more than 25 degrees above the horizon and you
are aiming at the sky, and nothing is marked. The ground is found by marching
the look against the height grid (`lookAtGround`), because it is not a
collision mesh and Babylon's picking finds nothing on it.

**Two rendering groups sit over the world.** Group 1 is the aiming mark,
drawn after the world with the depth cleared, because a mark lying on the
ground is buried by half a metre of grass. Group 2 is whatever is in your
hands, drawn last of all, so a hoe held against a wall stays in your hand
instead of vanishing into the stone.

A square is one metre. Where it has been broken is the **first thing in this
game the clock cannot work out again**: the weather, the snow, the wet ground
and the seasons are all functions of the date and are never stored, but a
square is tilled because somebody tilled it. `tilledField` holds them, packed
one to a number, and they go into the save.

**Soil is geometry, not paint.** Roads are painted into the terrain's own
vertex colours, which costs nothing — but the finest terrain vertex is every
4 m, and a farm square is 1 m, so there is nothing to paint it on. Each square
is instead a thin instance of one ridged tile, all of them in a single draw
call, the way the cobbles and the wildflowers are drawn. That also means no
terrain patch ever has to be rebuilt while you play.

Only the squares within 140 m of the eye are laid, and they are laid again
every 12 m the player moves. A field on the far side of the island is still
remembered; it is simply not drawn, the same rule the stones follow.

| A square cannot be broken       | Because                                |
| ------------------------------- | -------------------------------------- |
| under more than 8 cm of snow    | dig the snow away first                |
| in standing water               | you cannot plough water                |
| within 1.2 m of the waterline   | too close to the water                 |
| within 40 m of the coast        | nothing grows in beach sand            |
| on a rise over 0.15 per metre   | too steep to work, about eight degrees |
| within 1 m of a road's edge     | that is the road                       |
| inside a settlement's clearance | somebody else's ground                 |

The tile is a unit square ridged into four furrows with a skirt hanging from
every edge. The skirt is what lets a flat tile sit on ground that is not flat:
across a square on the steepest slope tilling allows, a corner is 7 cm off the
middle, and without a skirt the daylight shows underneath. Its winding was
checked against `CreateBox`, 0 of 52 triangles wound outward against the box's
0 of 12.

Grass is kept off a broken square by a blocker like any other, but adding one
must not rewrite all 200,000 blades: `GrassBlockerGrid.add` sorts the new
blocker in and `Meadow.refreshArea` rewrites only the blades standing over it.

**A field is kept, its plants are not.** The save holds what was sown, where, when,
and when it was watered. How far it has grown is replayed from the weather since. The
guide is `src/world/farm/README.md`: the three crops, how they grow, and what `E`
does with each thing in hand.

**The seasons are real and the speed is not.** Real barley takes four months, which
is about forty hours of play. Here grain takes 10 to 12 days and turnips about 6,
in good weather. Simulated over four years of this game's weather, turnips and rye
sown in the driest spells die without water, and one or two waterings save them.

**One draw call for each stage and detail level**, however large the field:

| Model of one square | Near  | Middle | Far |
| ------------------- | ----- | ------ | --- |
| grain in ear        | 1,416 | 216    | 60  |
| green grain         | 900   | 180    | 60  |
| ripe turnips        | 684   | 264    |     |

Near ends at 7 m for grain and 9 m for turnips. The middle level ends at 26 m for
grain. Nothing is drawn past 140 m, where the soil ends too.

### Going to bed

`E` at the bed in the small cottage on the south side of the street sleeps until
the next 07:00. Only the clock is moved. The weather, the snow and the crops are all
functions of it, so nothing else has to be told that a night has passed.

### The village street is cobbled

5,771 stones, each a six-sided tapered block bedded into the ground with
3.5 cm showing, laid on a 42 cm grid with their size, turn, colour and offset
hashed from the square of ground they sit on — the same trick the grass and
the wildflowers use, so the street is identical every time it is built. One
draw call for the lot, and no collision: the player walks on the ground they
are bedded in.

**A box read as a tile dropped on the street.** The shading down a stone's
sides is what the eye reads as roundness, and a box has none, so the stones
are tapered — narrower at the crown than the base. Written as raw
`VertexData`, their winding was checked against Babylon's own box rather than
by eye: 0 of 18 triangles wound outward, matching `CreateBox` exactly.

## Rocks

420 loose stones, 0.5 m to 1.7 m across, and the rocks framing each spring.
Stones are thrown at the whole map and kept only where the ground has room for
them — dry, gentle, clear of houses and trees — so the scatter follows the
island without knowing it.

Only those within 250 m of the player exist at any moment — about 45 of them.
The rest are shapes waiting to be built; see
[Render distance and streaming](#render-distance-and-streaming). On the
Crescent, the land past today's island gets its stones a tile at a time as
the player nears it; see
[Stones, dens, snow and names on the new land](#stones-dens-snow-and-names-on-the-new-land).

### Two meshes per rock

**The rock you see does not collide.** What you bump into is an invisible
upright prism round the rock's outline: plumb sides, a level top, and no
material. It took getting it wrong to learn why each of those matters.

| Measured                                  | Before     | After    |
| ----------------------------------------- | ---------- | -------- |
| Walks into a stone that ended inside it   | 491 of 960 | 0 of 960 |
| Walks that left the player unable to move | 82         | 0        |
| Started inside a stone, could walk out    | —          | 60 of 60 |
| Cave-mouth rocks that trapped anyone      | —          | 0 of 26  |

- **Plumb sides.** Babylon's solver slides the player along whatever it hits,
  and along a rounded stone that slide runs downward. The ground is not in the
  solver, so nothing caught them: they sank below the ground, under the stone's
  buried edge.
- **No material.** `AbstractMesh` passes `!!subMesh.getMaterial()` to the
  collider as "test back faces too". A player under a visible stone found a
  wall in every direction and could not move — and saw the ground through it,
  because the inside of a rock is back faces, which are not drawn. A collider
  with no material is one-sided: from inside, every way is out.
- **Level top**, at three quarters of the stone's height, so a big stone can be
  stood on — stepped onto if it is low, climbed with Space if it is not.

The prism follows the stone's **body**: where it stands at least 30% of its
height. Out past that the stone is a skirt a few centimetres thick, half
buried, and a collider there would stop the player in thin air.

### Settling onto the ground

The same bug had a second way in. The step that keeps the feet down walking
downhill used to set the player's height straight onto the ground. Near its
edge a stone rises only a centimetre or two out of the ground, so "straight onto
the ground" was a centimetre inside the stone. Now every vertical move goes
through `moveWithCollisions`, and if anything stops it short, the feet stay
where it left them.

### No gap under a stone

Each stone is grown up from the ground under **each of its vertices**, not from
one height for the whole stone. On a slope, a stone set at one height hangs
over the downhill side and the gap under it shows the ground straight through.
Grown per vertex, the rim is sunk 0.35 m everywhere: of 2,191 outer points, none
stands above the ground.

**Grass meets a stone exactly where it comes out of the ground**, and is short
at its foot — see [Where grass meets things](#where-grass-meets-things). It was
once cleared in a square, which left a bald patch at every corner of every
round stone and still let blades up through its sides.

### Drawn inside out, and how that was caught

For two rounds every loose stone was drawn inside out: the faces towards you
were culled, and you saw the inside of the far wall. The winding had been
"fixed" by looking at a screenshot, and **an inside-out convex shape has the
same outline as a solid one** — the eye reads it as solid. It was caught by
putting a red, unlit ball inside a stone: it showed through. The faces are now
wound with their cross products pointing into the rock, Babylon's front face,
and a red ball inside a stone, inside a cave rock and under the terrain are all
hidden. Test winding that way, never by looking.

## Village

Ten houses along one street, five a side, facing each other. Every one is built
from code at startup. The only thing downloaded is a 20 KB picture of the floorboards.

Phase 0 built the shells, **Phase 1 dressed them** in stone and timber, **Phase
2 hung the doors and shutters**, and **Phase 3 lit the fires**.

### You can walk inside

That is the whole reason these are built rather than loaded. A house is four
walls with holes cut in them, so a doorway is a real gap you walk through.

A wall is not one mesh with holes punched through it. It is a row of solid
boxes, one for each stretch of wall the openings leave behind, plus an apron
under each window sill and a lintel over each opening. Boxes are what the
collision solver handles well, and what the industry settled on after
brush-based CSG fell out of use in the early 2000s.

Two failures come free with that choice:

- **Walls are 0.35 m thick.** Sprinting covers 0.133 m in one simulation step,
  so there is a factor of 2.6 between the two. Thinner than a step and the
  player crosses the wall entirely between two checks, touching nothing in
  either — which is exactly how the old downloaded houses let you inside.
- **The roof mesh carries no collision.** It is a single sheet, and a sheet is
  something to fall through rather than something to stand on. An invisible
  solid behind it does the stopping — see below.

### Wooden floors

Every house has a floor of oak boards, 19 cm wide and up to about 3 m long, laid the long way of the
room, with two boards across each doorway (`houses/layFloorBoards.ts`). All 25 floors are one
mesh, 4,920 triangles and one draw call. It is never hidden by distance, so no shader is
built at the first door. The boards stand 2 cm over the ground and nothing collides with
them. Their picture comes from `tools/blender/build_floor_texture.py`.

### Sizes

|                |                             |
| -------------- | --------------------------- |
| Doorway        | 1.4 m wide, 2.05 m tall     |
| Window         | 0.95 m wide, sill at 1.05 m |
| Wall thickness | 0.35 m                      |
| Wall height    | 2.4 m to 3.4 m, by house    |

The doorway is wider than a real medieval door, which was about 1.0 m. The
player's collision ellipsoid is 0.8 m across, and level design guidance is that
a gap needs to be roughly twice the player's width before it stops feeling like
a snag. Phase 2 hangs a narrower door leaf inside the opening.

### Stone and timber

Four kinds of detail, all of it boxes, all of it decoration:

|                 |                                                                                    |
| --------------- | ---------------------------------------------------------------------------------- |
| Plinth          | A rough course of stone along the foot of every wall, 36 cm high                   |
| Scattered stone | Single stones showing through the plaster, thinning out with height                |
| Quoins          | Dressed blocks stacked up each corner, turned alternately                          |
| Timber          | A plate under the eaves, a lintel over every opening, posts on the solid stretches |

**Decoration is placed on the wall segments, not on the wall.** The segments are
what is left after the openings are cut, so a stone can never land across a
doorway or a window. That is checked: 67 openings, nothing covering any of them.

Two details earn their place more than the rest. **Quoins** are where real
builders spent their good stone, so they are the one thing that most says
masonry rather than painted box, and they hide the seam where two walls meet.
**Lintels** are what a hole in a wall needs above it; without one an opening
reads as a hole cut in cardboard.

Stone gathers low on the wall and thins towards the eaves, because the vertical
position is squared before use. That is roughly where weather and repair leave
it in real life.

**Nothing here collides or casts a shadow.** Every piece is a few centimetres
proud of a wall that already does both, so paying twice would buy nothing you
could see. It also means a stone can never snag you.

Placement is random but **seeded from the house's name**, so the village is
identical on every load. Stone and timber run on separate streams, so changing
how stone scatters does not reshuffle every beam in the village.

1,488 stone blocks and 223 beams across the village, merged down to two meshes
per house.

### Fine detail is skipped where it cannot be seen

Decoration sits on its own render layer (`src/world/fineDetailLayer.ts`) and is
left out of two passes:

- **The mini-map**, which shows 90 m of ground in 220 pixels. A 4 cm stone is
  far smaller than one pixel there.
- **The god-ray occlusion pass**, which re-renders the world in black to work
  out what blocks the shafts. Something flat against a wall already in that
  pass cannot change the silhouette.

Together those took the frame from 249 draw calls back to 189.

Past 150 m it is not drawn at all, and nor are the shutters — a 20 cm timber
is a pixel there, and every house carries a dozen draws of it. Window bolts,
their keepers and door bars go sooner, past 40 m: a bolt is a 1 by 4 pixel mark
there, and the 94 windows carry two each, which were drawn at any distance.

## Doors and shutters

| Input                           | What it does                |
| ------------------------------- | --------------------------- |
| Walk into a door                | Opens it                    |
| Lean on an open door's far edge | Shuts it                    |
| `F` at a door, from inside      | Drops or lifts the bar      |
| `E` at a window                 | Opens or shuts the shutters |
| `F` at a window                 | Bolts or unbolts them       |

Ten doors and 57 windows, 124 leaves in all. A prompt appears when you are
close enough for a key to do something. Doors get no prompt for opening,
because walking into one is the whole control.

### A push always swings the leaf away from whoever pushed it

From the street a door opens inwards; from inside it opens outwards; leaning on
an open leaf swings it shut. That single rule is what makes it impossible for a
door to sweep through the player, which is the usual way a push-to-open door
goes wrong. Games solve it the same way, with a door that is hinged both ways
and picks its direction from where you are standing.

Three things stop a door fluttering, and all three were needed:

- **A push is ignored while the leaf is still moving.** Without this the door
  reverses part way through its own swing and never arrives.
- **Shutting is judged at the leaf's far edge**, where a hand would go, not at
  its middle. The far edge of an open door is the part furthest from the
  doorway.
- **Shutting also requires you to be clear of the doorway.** Otherwise walking
  in through a door you just opened slams it behind you.

### The collider is not the door

A real plank door is about 3 cm thick. Sprinting covers 13 cm in one simulation
step, so a collider that thin could be crossed between two steps without ever
being touched. The boards you see are 6 cm; the invisible collider on the same
hinge is **22 cm**. Shutters get the same treatment at 12 cm.

### Barring and bolting

The bar is a **drawbar that slides**, not something on a hinge: that is how it
was actually done, and sliding is one number to animate with no rotation to get
the wrong way round. It waits for the door to shut before sliding across, so it
is never seen lying over an open doorway.

**The bar can only be reached from inside.** Pressing `F` from the street does
nothing at all. While it is down the door will not open for anyone, from either
side. Pressing `F` again inside lifts it.

Windows get a **small bolt that drops** from above instead. A beam the size of a
door bar across a window would cover the whole opening and look absurd.

Shutters open until they lie back flat against the wall, which is what real
shutters do and the reason they can carry collision without becoming something
you snag on.

Cost measured while running: **0.055 ms per step** for all 67 openings, against
a 16.7 ms budget. Nothing needed optimising.

## Fireplaces, chimneys, fire and smoke

Every house has a hearth burning and a chimney smoking, and the nearest fire
within 10 m is heard (see Sound): one fire at a time, as one firelight is lit
at a time.

**`E` puts a fire out, and `E` again lights it**, for the player who stands in
the house within 2.1 m of the hearth and looks at it. The line on the screen says
which. The flames go at once in a puff of steam, the light fades over about four
seconds, and the chimney stops smoking. The room is then as dark as the windows leave it. The
saved game keeps which fires are out. Only the light's strength changes, so no
shader is built: twelve presses over three fresh starts gave no frame over 40 ms
(WebGPU, RTX 4050 Laptop). An earlier run had one frame of 1.1 s at the first press,
and it was never seen again; look there first if `E` is ever reported to freeze.

**The smoke leaves from the middle of the stack.** The stack stands outside
the chimney wall, and a wrong sign once put the smoke point 0.75 m inside that
line instead: from the side the smoke rose out of the air over the roof. It
hid for a long time because a steady wind carried the smoke away; on the calm
days the wind now has, it rose straight up beside the chimney.

### Where the chimney goes, and what it costs the wall

The stack climbs the outside of a **gable end**, the way these were really
built, rather than passing through the roof. That means the roof needs no hole
cut in it.

**The chimney wall carries no windows at all.** A window there would end up
behind the stack or behind the chimney breast. That is why the village has 43
windows rather than 57. Which gable end takes the stack is fixed per house and
varies between them, so the street does not read as one house repeated.

Everything about a fireplace is placed in a frame of reference stuck to that
wall — across it, out through it, and up. The same numbers then build the
fireplace whichever of the four walls it lands on, with no axis swapping.

### The fire and the smoke are not the same effect

They are in different places and behave in opposite ways, so they are separate
systems on separate leashes.

|             | Fire                                 | Smoke                             |
| ----------- | ------------------------------------ | --------------------------------- |
| Blending    | Additive, so overlaps brighten       | Alpha, so it darkens the sky      |
| Gravity     | **Upward.** Hot gas accelerates away | Slight rise plus a sideways drift |
| Life        | 0.45 to 1.05 s                       | 2.3 to 4.2 s                      |
| Size        | Small, tapering as it climbs         | Grows from 0.32 to 2.3            |
| Runs within | 20 m                                 | 150 m                             |

**Both were tuned by looking, not by guessing.** Three things had to be fixed
that no amount of reading would have caught:

- **Large particles read as floating balls** however they are coloured. It is
  the overlap of dozens of small additive ones that looks like flame.
- **Particles are densest where they are born**, so starting them at full
  strength piles opaque white into the bottom of the hearth however low the
  alpha goes. They now fade in over the first quarter of their life.
- **Smoke stacks its own alpha.** A value that looks right on one particle turns
  into solid black on twenty. It came out looking like a foundry before it came
  out looking like a cottage.

Every chimney drifts the same way, which is what makes it read as wind rather
than as ten unrelated effects. How fast the smoke climbs follows how cold it is outside,
and on a still, clear night it stops under the warmer air and spreads (`liftSmoke`).

### One firelight for the whole village

There is exactly **one** point light, moved to whichever fire the player is
nearest and given a flicker from two waves at unrelated speeds. Ten point lights
would blow past the four a standard material will consider at once, and the
player can only ever be in one room, so nine of them would light nothing anybody
could see.

That takes the scene to **3 lights: ambient, the sky's, firelight.** The sky's is the
sun by day and the moon by night (see Shadows). A material takes four, so one place
is free; a fifth light would silently stop one of the others being used. Lanterns and
lit windows are added by a shader instead (see Night lighting).

### Standing in the fire

You cannot. The visible surround has to leave the opening clear so the fire can
be seen through it, so a separate invisible block fills the opening. You can
step onto the hearthstone — it lifts you 9 cm, which is what a hearthstone does.

Cost of the whole system: **0.001 ms per step**, plus whatever the particles
themselves cost on the GPU. Five fires and ten smoke plumes run from the middle
of the street; none of the fires run from the far corner of the platform.

### Ten different houses, not one repeated

`houseShapes.ts` holds ten sets of dimensions: width, depth, wall height, roof
rise, and which way the ridge runs. No two match. Window counts are not in that
table because they follow from wall length, so the bigger houses pick up more
windows on their own.

`villageHouses.ts` puts them on the street. A house sits back from the middle of
the street by half its own depth, and its door always faces the street.

### The hamlets

Five more settlements are scattered 400 m to 800 m out, three cottages each
round a green rather than ten along a street, in `hamletLayout.ts`. Every door
faces the middle of its own green.

**They are not cheaper stand-ins.** They come out of the same `buildHouse`
call as the village, so walking twenty minutes towards a roof on the horizon
gets you a house with doors that open, shutters that work and a fire lit
inside. Only the small shapes are used — the barn, the longhouse and the hall
stay village property.

`settlements.ts` is the list everything else reads. Each entry carries a
`clearance`, which is how the terrain knows to lay level ground for it and the
stone scatter knows to keep off it: a settlement has no other way to announce
itself.

Twenty-five houses in total, built in 178 ms.

Each house is **two drawn meshes**: the four walls merged into one, and the
roof. Twenty-odd boxes per house would otherwise be twenty-odd draw calls each.
The merged wall mesh does the colliding itself — there is no hidden collider,
because the visible geometry is already nothing but thick axis-aligned boxes.

Ten houses cost 40 meshes and 47,143 vertices for the whole scene.

### The roof collider

`collideRoof.ts` adds one invisible mesh per house: the loft. Two roof planes on
top, a flat floor at the top of the walls, two triangles closing the gable ends.
**Eight triangles, six corners, ten houses.** It never renders and never casts a
shadow.

**This is the only sloping collider in the game**, and it took being wrong twice
to get here.

| Attempt            | What happened                                          |
| ------------------ | ------------------------------------------------------ |
| No collider        | you fall through the roof onto the floor               |
| Staircase of boxes | solid, but you sink into it and then creep up it       |
| Solid wedge        | you land on the surface, walk up and down it, stay put |

The staircase is the trick the tree colliders use, and it is wrong here for a
measurable reason. **The player's collision shape is an ellipsoid 0.4 m in
radius, and steps small enough to hide are a few centimetres.** An ellipsoid
resting on a staircase touches step _corners_, not step faces, and the contact
normal at a corner points sideways as well as up. Standing still, that slid the
player down the roof at 3.6 cm a second; moving, it wedged them between two
corners and squeezed them along.

That is not a tuning problem. An ellipsoid of radius `r` only rests stably on a
staircase when the step rise is under `r − √(r² − d²)` for step depth `d`. On
these 37° roofs that needs steps roughly `2r` deep — 0.8 m — which would stand
you 0.6 m above the shingles.

The reason to avoid a sloped collider does not reach a roof. The danger is that
a slope works like a ramp and lifts a player who walks into it; the lowest point
of this one is the top of the walls, **2.4 m up on the shortest house in the
village** — above a 1.11 m jump and above the 2.0 m a climb reaches. There is no
way to walk into it.

The collider stops at the walls, so the 0.4 m eave overhang is not solid. Out
there it would hang below the wall top and be an invisible thing to hit your
head on while walking round the house. Standing on a roof, the floor runs out
0.4 m before the edge you can see.

## Grass

**Two patches, both following the player.** One patch cannot do both jobs: dense
grass has to stay small or it costs everything, and a small patch ends in a hard
edge with bare ground beyond it, which is the first thing the eye finds when you
look up.

|         | Near        | Far                |
| ------- | ----------- | ------------------ |
| Blades  | 200,704     | 147,456            |
| Across  | 40 m        | 108 m              |
| Density | 123 per m²  | 13 per m²          |
| Drawn   | as modelled | half as tall again |

The far patch is sparse standing in it and solid from any distance, because
looking at the horizon you see grass at a grazing angle and blades that stand
well apart on the ground still overlap completely from there. Being taller helps
that, and also softens the join with the dense patch.

Literal half density over that area would be 813,000 blades, four times the near
patch. Thirteen per square metre is what actually looks right.

Both patches run the same code with different numbers, from `grassLayout.ts`.
Cost together: **0.07 ms per step sprinting**, two draw calls.

**The grass is drawn once per frame, not three times.** First person renders the
world through three passes — the view, the mini-map, and the god-ray occlusion
pass — and the grass was in all of them. It is now kept out of the last two: it
is invisible at map scale over ground that is already green, and it
blocks nothing a shaft of sunlight would miss. That took first person from
4.08 million triangles a frame to 1.97 million.

**The breeze is animated on the shared blade mesh, not per blade.** Every blade
is a thin instance of one 5-vertex mesh, so moving those five vertices moves all
200,704 of them, on the GPU, every frame, for nothing. The tip traces a slow
figure over about 3.4 seconds: 9 cm forward, 5 cm sideways, on a 46 cm blade.
The base stays planted.

An earlier version leaned each blade individually and swept the field in slices,
because rewriting 200,000 transforms per frame is far beyond the budget. Each
blade only refreshed 1.7 times a second, and it read as lag. Per-blade wind
needs a vertex shader, not a CPU sweep.

Because every blade carries its own yaw, they do not all lean the same way: the
field rustles rather than tilting as one slab.

Every blade is a **thin instance** of one 3-triangle mesh, so the whole field is
**one draw call**. Their transforms live in a single `Float32Array`; only the
blades that changed are sent to the GPU, with `thinInstancePartialBufferUpdate`.

Blades lean away from anything registered with `grass.addPusher(node)`, and
stand back up over 0.5 s. **Pushers are opt-in.** The ground and the walls are
never added, so the platform itself never flattens the grass.

A blade's offset, yaw and height come from a hash of the **world cell** it
stands in, not from its slot in the buffer. Walk away and back and every blade
is exactly where it was.

**The patch is a torus.** A blade's slot is its world cell modulo the patch
width, so sliding the patch rewrites only the blocks that genuinely entered it.
Rebuilding all of it cost 6.7 ms, which is a dropped frame every metre you walk.

**Blades are stored block by block** (`grassSlots.ts`), in squares one recentre
step wide, and every change is sent as a few short runs. This was the worst
stutter in the game. Row by row, a slide sent the whole buffer — 12.8 MB for the
near patch — and bent blades were sent as one run from the first to the last,
which near the patch's wrap-around line, every 40 m, was also the whole buffer,
every step. Measured over 400 m at a sprint:

|                | Sent to the GPU | Per second |
| -------------- | --------------- | ---------- |
| Row by row     | 42.3 GB         | 846 MB     |
| Block by block | 694 MB          | 14 MB      |

A test replays every upload onto a copy of the buffer and checks the copy
matches the CPU's exactly after the walk, so no changed blade is ever missed.

Cost measured while running, breeze included: **0.17 ms per step on average,
1.06 ms at worst**, against a 16.7 ms step. Standing still it is 0.07 ms.

Pushers carry a `bottomOffset` so the grass knows when one has been lifted clear
of it. Without that, jumping drags a flattened circle around underneath you.

Two traps here:

- **`thinInstance*` needs `import "@babylonjs/core/Meshes/thinInstanceMesh"`.**
  Nothing else pulls it in, and without it the entire API is absent from `Mesh`.
- **`a.multiplyToRef(b)` is the Hamilton product `a * b`, which applies `b`
  first.** Composing a world-space lean with each blade's own yaw the other way
  round rotates the lean by that yaw, and every blade falls a different way.

Blades receive shadows but never cast them. 9,000 blades in the shadow map
would cost a second render of the whole field and blur the player's own shadow.

### Seen from the air

From the broom each patch was a square of darker green with sharp edges, following
the flier over the land. Now blades drop out over the last 30% of a patch's reach,
each by a hash of its own root, and the reach is measured from the eye in all three
directions (`grassEye`, `grassTintCode.ts`). So a patch ends in a ragged round edge
on foot, and is gone when the flier is further up than it reaches: about 20 m for
the near one and 54 m for the far one. No blade is moved or sent again for it.

Over 42 m/s the grass fades out, and from 60 m/s none is laid out (`NearDetail`). At a
rocket's speed laying it out again took 13 ms every step, for a blur.

### Where grass meets things

Stones, trunks and walls each keep grass out with **their own shape**, and let
it grow back over 35 cm: none inside, 30% of full height right at the edge,
full height past the fade — the way grass really thins into the foot of a
stone. It used to be cleared in axis-aligned rectangles, so every round stone
and every trunk sat in a square bald patch, and blades grew up through the
stones' sides wherever the square was too small.

| Object | Shape                                                          |
| ------ | -------------------------------------------------------------- |
| Stone  | the line it comes out of the ground, measured in 64 directions |
| Trunk  | a circle the size of the trunk at the ground                   |
| House  | its walls and a 20 cm margin                                   |

A stone's outline comes from the same surface its mesh is built from, sunk rim
included. With 32 directions, 92 spots between them still let a blade through
the stone; with 64, none of the 420 stones does, checked at 64 directions and
every 2 cm out.

Blockers are sorted into a 4 m grid, so each blade asks the one or two near it.
Asking all 489 for every blade was a hundred million checks each time the grass
was laid out; the whole field is now laid out in about 75 ms.

## Trees

Every tree is made in Blender and drawn by the forests (`src/world/forest/`): two oaks, two
birches, two spruces, a willow and a hazel bush, in `public/models/trees.glb`. The scripts are
in `tools/blender/trees/`, with a guide of their own. Until December 2026 the village had 44
trees of its own, grown from code, with every branch solid. **They stand in the same places
and are now copies of the same eight shapes** (`villageTrees.ts`), which took away 88 meshes
and 44 collision shells. Only trunks are solid now, so nobody can stand on a branch.

Their positions are scattered rather than listed (`treePlacements`): points thrown round the
village and kept if they are clear of the houses, the spawn and every tree already placed.

### Leaves and bare twigs from one picture

A crown is some hundreds of cards, each a photograph of one twig. The picture holds numbers,
not colours (`leafSheet.ts`):

| Channel    | Holds                                         |
| ---------- | --------------------------------------------- |
| Red, green | how light the leaf is against its own colour  |
| Blue       | the bare twig, also where a leaf lies over it |
| Alpha      | each leaf's turn to fall, 0.52 to 0.94        |

So the season raises one number and the leaves come down one by one, until the bare twigs are
left. `LeafSheetPlugin` draws it, in GLSL and WGSL. Two rules keep it right:

- **What is kept for the distance shrinks with the leaves** (`leafLook.y`). Thin things are
  helped along as they get small. With the same help in winter, far oaks kept their leaves
  until spring.
- **The light on leaves is turned towards the sky** when the file loads (`TO_THE_SKY`). Left
  as they lie, the undersides of the crowns were black.

### Wind

Three motions added together in the vertex shader, which is how vegetation wind
is done everywhere:

|              | Rises with                                          | Speed  |
| ------------ | --------------------------------------------------- | ------ |
| Trunk bend   | the **square** of height, so the base stays planted | slow   |
| Branch sway  | distance out from the trunk                         | medium |
| Leaf flutter | nothing; it is a flat couple of centimetres         | fast   |

A gust envelope scales the first two up and down over about thirty seconds, so
the wood breathes rather than oscillating. Above a few metres a tree leans evenly.

It is a **material plugin on the standard material**, so lighting, shadows and fog keep
working. **No per-vertex data and no extra buffers**: every instance is a whole tree, so
`finalWorld[3]` is its foot, and the difference is the height and the distance from the trunk.
The phase comes from where the tree stands, so no two trees move together.

**Leaves bend and sway by exactly as much as the wood.** They are separate
meshes and nothing but those two numbers keeps them together; make the leaf sway
larger and the leaves slide off their twigs. Only the flutter is theirs alone.

The shader is written in both languages (`windVertexCode.ts`). A vertex shader that moves
geometry does not move its **shadow**, because the shadow pass runs a different shader.
The trunk bend is a few centimetres, so the drift is not visible, but it is there.

## Forests

**Light, medium and deep forests, over both maps, with open grass between them**
(`src/world/forest/`, with a guide of its own). The share of the land each
covers, the open land including the bare mountains:

| Map          | Open | Light | Medium | Deep | Trees, about |
| ------------ | ---- | ----- | ------ | ---- | ------------ |
| The island   | 61%  | 13%   | 17%    | 10%  | 18,000       |
| The Crescent | 70%  | 11%   | 15%    | 4%   | 200,000      |

| Forest | Trees stand on     | What it is like                                  |
| ------ | ------------------ | ------------------------------------------------ |
| Light  | 13% of the places  | single trees in full grass and flowers           |
| Medium | 40%                | shade in patches, some bushes, thinner grass     |
| Deep   | all, in its middle | closed crowns, a dark floor, few flowers, glades |

Spruce grows in its own country and up the hills, oak and birch elsewhere, willows by the
rivers. Nothing grows within 30 m of a house's settlement, on a road, by the water, on a
steep slope or above about 60 m. **A saved field stays**: no tree is planted on tilled ground.

**The three choices that make it cheap.**

1. **A place decides, nothing is stored.** Each 5.2 m square of ground has its own dice.
   The same forest comes back however it is reached, and the save knows nothing of it.
2. **A crown is some hundreds of cards with a twig of leaves on each**, cut out by a picture.
3. **Past 60 m a tree is one flat picture of itself**, turned to the eye, photographed in
   Blender from 24 sides and heights. The picture knows the bare branches too, so autumn
   and winter need no second one.

Frame at 1920 x 1080 on High, WebGPU, headless Chrome with vsync off, an RTX 4050 laptop,
25 December 2026, the trees drawn and then hidden in the same run. Noise is about 0.3 ms:

| Place                    | All trees | No trees |
| ------------------------ | --------- | -------- |
| From the village, out    | 7.0 ms    | 6.4 ms   |
| Along the village street | 7.7 ms    | 7.7 ms   |
| Deep forest              | 5.6 ms    | 4.9 ms   |

The next table is older: the trees that were grown in code, on a processor held under its
normal speed. It is kept for WebGL and the Crescent. Read the difference and not the size.

| Place                      | WebGPU with | without | WebGL with | without |
| -------------------------- | ----------- | ------- | ---------- | ------- |
| Island, deep forest        | 39.4 ms     | 35.9 ms | 26.8 ms    | 24.8 ms |
| Island, a forest's edge    | 46.3 ms     | 43.6 ms | 30.5 ms    | 28.7 ms |
| Island, the village street | 44.4 ms     | 43.1 ms | 26.9 ms    | 26.9 ms |
| Island, 90 m up            | 38.1 ms     | 37.5 ms | 22.4 ms    | 21.3 ms |
| Crescent, far from a house | 17.5 ms     | 15.3 ms | —          | —       |

**What is slow is the village, not the forests**: some 300 separate meshes.

Planting all in sight takes 0.13 s, and is held to 0.7 ms of a step while playing. Checked on
both maps, 270,000 trees and bushes: none on a road, in water, at a house, in a stone or
against a village tree, and the same ones after going away and coming back.

**What is missing:** a tree cannot be cut down, the crowns do not keep the rain off, and the
mini-map shows the dark ground of a forest, not its trees.

## Player

A 1.8 m capsule with the camera in its head at 1.62 m. Yaw turns the whole
body, pitch only tilts the view.

Movement runs on the fixed 60 Hz step, so walking speed does not change with
frame rate. Walking two directions at once is not faster than one.

Walk 4.5 m/s, run 8 m/s on Shift.

**The player's own eyes never draw their body** (`OWN_BODY_LAYER`). The eyes
are drawn between the last two steps; the body stands where the newest step
put it. At the normal speed the eyes stay inside the capsule, whose faces
point outward, so nothing showed. With the travel speed raised to 8, a sprint
is 1.07 m a step: the eyes left the body in 58 of 153 frames and watched it
run on ahead. Leaving it off the eyes' layer changes no shader. The fly
camera and the mini-map still draw it, and its shadow is still cast, because
a shadow map draws its own list of casters. The god rays' pass has no list
and follows the eyes' mask, so the body no longer blocks the sun either.

Jumping peaks at 1.11 m and lands after about 0.64 s. Two forgiveness windows
make it feel right: 0.12 s of coyote time after leaving the ground, and 0.12 s
of input buffering so a press just before landing still jumps.

### Air control

**Horizontal speed is state, not something recomputed from the keys every
step.** On the ground the legs set it outright, which is what makes walking feel
immediate. Off the ground there are no legs to push with, so the speed carried
off the ground is kept and only nudged, in `steerInAir.ts`.

Only the part of your speed already pointing where you are asking to go counts
against the limit. That one detail is what makes it feel right:

|                                            |                                                                             |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| Jump from a standstill, then press forward | you creep up to **2 m/s**, and cover **1.10 m** over the hop                |
| Walk the same 0.64 s on the ground         | **2.88 m**, so a jump is well under half                                    |
| Jump while sprinting at 8 m/s              | forward adds nothing, and you keep all **5.07 m** of it                     |
| Press sideways, either case                | full 2 m/s of steering, because sideways is a direction you had no speed in |

Momentum is never taken away in the air. Air braking belongs to the ground, and
the ground takes it back the instant the feet land.

### Travel speed

**World → Travel speed** multiplies walking and running, 1x to 8x, for crossing
a two-kilometre island. At 8x a sprint is 64 m/s, over a metre per step, and
still stops 0.40 m short of a house wall — Babylon's collision is swept, so it
does not step through a 0.35 m wall between one check and the next.

### Slopes you cannot stand on

**Babylon's solver has no idea what a slope is.** It pushes movement along
whatever it hits, so a player can walk straight up a sixty-degree rock face at
a metre a second. Anything leaning past about **48 degrees** is refused — on the
ground by reading the grid's slope, on meshes by one ray down each step in
`standableGround.ts`.

On the ground, walking into a slope too steep to climb takes away the uphill
part of the move and leaves the rest, so walking into a mountainside turns into
walking along it instead of stopping dead. Walking downhill, the feet are glued
to the ground as long as it falls away no faster than a walkable slope; without
that the player walks off the brow of every hill into a tiny fall.

Too steep is not treated as "blocked" but as **not ground at all**: it gives no
footing, so it brakes nothing, the drift is not taken back, and gravity goes on
building until the player is off it. House roofs are 37 degrees and stay
walkable, which is the one existing surface this had to leave alone.

### Stepping over things

**The solver has no step either.** Sliding along the vertical face of a kerb
removes every bit of the forward motion, so a **six-centimetre lip stops a
sprint dead** — at a bridge end, or the edge of a stone.

So a move that got less than 70% of what it asked for is tried again from
0.4 m higher, and the player is dropped back onto whatever they cleared. Two
rules keep it honest:

- 0.4 m is under the 0.5 m where a climb starts, so a step and a Space-press
  never argue about the same ledge.
- **The step only happens if the place it lands can be stood on.** Without
  that, a player facing a rock face could stair-step 40 cm at a time straight
  up it and the slope limit would mean nothing.
- **Only over something no taller than a step.** Three rays go forward at
  step height plus 2 cm, from the middle and both sides of the body; if one
  hits, there is no step. "Can be stood on" was not enough: it says yes when
  nothing is under the body's middle, and the round body always gets a little
  further from 0.4 m up. So a sprint into a 0.9 m barrel stair-stepped onto
  its top. Before this rule, walking and sprinting climbed 1.05 m to 1.2 m;
  now 0.9 m and taller stop the player.

Between 0.45 m and 0.75 m the player still walks up, before and after that
rule. That is the solver itself: the body is round at the bottom, and the
solver slides it up and over a low edge. It is not the step.

### Standing still means standing still

**Babylon's collision solver has no friction.** On a slope it answers the
downward push of gravity by sliding the player along the face. Measured on a
house roof: 4 cm a second, hands off the keys, which walks you off the eaves in
under a minute.

So when the floor stopped the fall and the player asked for no horizontal
movement, `PlayerController` puts x and z back where they were. Nothing asked
for that movement. Walking up or down a slope is untouched, because that
movement was asked for.

### A wall is not a floor

**Jumping at any wall with W held left the player hanging in mid-air**, about
1.05 m up, for as long as W stayed down. Every house wall did it.

The cause is in Babylon's solver. After sliding along a face, it throws away
whatever is left of the move once it is under 1 cm (`CollisionsEpsilon * 10`,
in the ellipsoid's units). At the top of a jump a step's fall is under 1 cm.
Pushed into a wall, the fall was thrown away, `PlayerController` read "the
floor stopped the fall", and `isStandable` agreed because nothing was under
the body. The player was standing. Each later step's fall was again under 1 cm.

`fallPastWalls` asks the solver again, straight down, for the part of the fall
that did not happen. A vertical move along a wall is never stopped by it; a
floor still stops it. It runs only when the fall came up short, the player
also moved sideways, and they did not rise. A player who rose was carried up
a slope, and dropping them again slid them back down it: the first version
did that, and walking up a roof was 11% slower. Measured on a 37-degree slope,
walking up, standing and walking down now match the old code to 2 cm.

**A long fall hurts**, on foot as well as off the broom (`knockHarm.ts`). It counts
the speed at the ground:

| Fall onto land | Health lost of 100 |
| -------------- | ------------------ |
| up to 11 m     | 0                  |
| 14 m           | 14                 |
| 20 m           | 38                 |
| 30 m           | 71                 |
| from 41 m      | all                |

A fall into deep water costs nothing, from 60 m either.

## Flying on the broom

`B` takes off, and `B` gets off again. The broom is in the starting kit, first in the
bag; an older save gets it once. It works from anywhere on you. A click with it in
hand does the same.

| Keys             | What the broom does                                        |
| ---------------- | ---------------------------------------------------------- |
| W                | flies where you look: 13 m/s level, faster down, slower up |
| Alt with W       | the same at 40 m/s, 60 in a dive                           |
| Alt with Z, or X | the rocket: 340 m/s, the speed of sound, until Alt is up   |
| S                | brakes, then backs slowly                                  |
| A and D          | drift sideways, 6 m/s, 15 with Alt                         |
| Space            | up, 6 m/s, 15 with Alt                                     |
| Shift            | down, the same; onto the ground or a roof it lands         |
| B                | gets off, at any height                                    |

**Without Alt it is a horse's gallop on purpose**, nearly three times a walk. Straight down it
reaches 24 m/s, and keeps some of that after. The travel speed setting multiplies it, never
past 40 m/s, or 60 with Alt.

**The rocket** takes 4 s to reach the speed of sound, with a flame, a roar and a boom as it
passes it. Nobody can steer over a hill 300 m off at that speed, so from 60 m/s an air
cushion carries it over the ground, the houses and the trees (`airCushion.ts`). Climbing
straight up it reaches the top of the sky, 4,200 m, in 22 s. X does the same as Z,
because the NVIDIA overlay takes Alt+Z for itself.

**The clouds can be reached**: see "Among the clouds, and over them". **Warm air lifts it**: see
"Warm and cold".

**`B` in a fall catches you.** That is how you come down a mountain, and how you
live through lightning.

**The wind carries it** (`blowOn.ts`), the more the higher you fly: a third of the wind
at the ground, all of it at 120 m. Measured into the wind of a thunderstorm, with
W held:

| Height | Way made good     |
| ------ | ----------------- |
| 4 m    | 8.1 m/s           |
| 40 m   | 7.0 m/s           |
| 130 m  | 3.7 m/s backwards |

Gusts there heave it by up to 2.5 m/s and roll it. In calm weather it holds still.

**Lightning takes what is high.** Over 45 m in a thunderstorm a strike may find the rider,
and half of all strikes do from 220 m. It costs 35 health and the broom is dead for 1.2 s,
a fall of 15 m. `B` then catches it, and the broom is level again 24 m under the strike.
Nobody under 45 m is struck, so there is always room for that.

**Running into things hurts** over 11 m/s. A wall at a gallop only stops you. Straight
down into the ground at 24 m/s costs 31 health.

**The edge of the world blows back.** A swimmer who gets there is put on the nearest beach.
A flier got there in minutes and jumped 470 m with no warning. Now a wind grows over
the last 80 m, to 60 m/s: a gallop stops about 43 m short of the line. A rocket is
slowed in time (`WorldEdge.roomAhead`). From 900 m up the line is 5 km further out.

**What had to change under a flier.** Four systems took the player's place for the
ground's:

- the shadows, 48 m round the player, left the ground below with none (`aimShadows`);
- the grass was a sharp green square (see "Seen from the air");
- the wet ground asked how wet it is at the flier's height, not the ground's;
- the mini-map looked from behind, past the ground (see "Mini-map").

**What it costs.** Frame times with the real broom, one browser at a time, 1600 by 900, an
RTX 4050 laptop at 165 Hz. The middle frame is 6.1 ms everywhere, the screen's own
rate, but for the climb on WebGL2 (8 ms). No frame in flight was over 34 ms.

| Slowest 1% of frames | 13 m/s | Dive, 18 m/s | 40 m/s  |
| -------------------- | ------ | ------------ | ------- |
| Island, WebGPU       | 9.3 ms | 8.3 ms       | 10.9 ms |
| Island, WebGL2       | 8.3 ms | 8.0 ms       | 9.9 ms  |
| Crescent, WebGPU     | 7.4 ms | 7.6 ms       | 8.9 ms  |
| Crescent, WebGL2     | 7.5 ms | 7.4 ms       | 9.1 ms  |

At 60 m/s, tried before the broom was built, the Crescent on WebGPU had frames of 74 ms: the ground ahead
was not ready. The rocket needed that solved: the grass and the snow's shape fade out when
they go by too fast to see (`NearDetail`), and the grass moves within a budget (`GrassMoves`).
At 340 m/s on the Crescent the middle frame is now 6.1 ms and the slowest 1% take 11.3 ms.
250 flights on each map ended with no crash into bare ground.

## Parkour

Line up with a wall and press **Space**. If there is a ledge in front of you,
you climb it instead of jumping; if there is not, you jump as before. One key,
two meanings, and it never fires when you did not ask.

|                  |                                                               |
| ---------------- | ------------------------------------------------------------- |
| Grabbable        | 0.5 m to 2.0 m above your feet — knee to 20 cm over your head |
| Broad top        | you end up standing on it                                     |
| Thin wall        | you go over and land on the far side                          |
| Works in mid-air | yes; jumping at a wall and grabbing the top is the point      |

### Finding a ledge

Four rays, in `src/player/findLedge.ts`.

1. **Face**, forward from **30 cm above the feet**. Cast from the chest it sails
   clean over a knee-high wall and finds nothing.
2. **Top**, down from 20 cm over your head, just past that face.
3. **Clearance**, up from the ledge.
4. **Landing**, down from 1.1 m past the face. Within 35 cm of the ledge and it
   is a platform to stand on; lower and it is a thin wall to cross, and this is
   where you land.

**Every ray carries a predicate, and it is not optional.** Everything solid here
is invisible, unpickable, or both — of the eleven solid meshes in the game only
the ground passes Babylon's default filter of enabled, visible and pickable.
Supplying a predicate replaces that filter entirely, so `mesh.checkCollisions`
picks exactly the world the player already collides with. No mesh flag anywhere
had to change.

### Standing room versus room to pass

To stand on a ledge you need to fit standing. To go _over_ something you only
need room to pass, so a vault asks for 90 cm rather than 1.85 m.

That one distinction is what makes **windows climbable**. The wall under a
window is a thin wall with a gap above it, which is precisely the case the move
is for. All 43 windows in the village can be vaulted through, and you land on
the floor inside. Demanding standing room refused every one of them.

Doors are refused, correctly — a doorway reaches the floor, so there is no ledge
to take hold of. You walk through.

**House walls are not climbable**: they are 2.4 m to 3.4 m, which is over the
limit by design.

**A barrel standing free is vaulted.** A barrel against a wall is not: there is
no room past it. Space is then an ordinary jump, which is high enough to land
on the barrel's top.

**There must be room past the ledge** (`findLedge`). One more ray goes forward
from 10 cm above the top, as far as the landing ray reaches plus the body's
radius. If it hits, there is no climb. The climb moves the player without the
solver, so before this rule a jump at a barrel by a wall carried the player
into the wall, and from there into the house.

### The climb

A scripted path, because `moveWithCollisions` cannot climb the very thing it
exists to stop you at. Writing the position directly needs nothing turned off: a
mesh's `checkCollisions` governs what other things do about it, not what it does
itself.

Two eased legs — 0.35 s up, 0.30 s over — and that is the whole animation. One
straight interpolation is a diagonal slide through the wall; up first and over
second is a climb.

The camera needs no special handling, because `syncCamera` rebuilds it from the
player's position every step. **Looking around stays free** during a climb:
taking the mouse away to play a cinematic fights the player's hand. The head bob
is fed no distance while climbing, or it reads the move as a sprint.

Finding a ledge costs 0.023 ms, and only runs when Space is pressed.

## Head bob

Three motions layered, in `src/player/HeadBob.ts`:

|                                  | Walk     | Run      |
| -------------------------------- | -------- | -------- |
| Rise and fall, once per footstep | 8.5 cm   | 15.1 cm  |
| Sway, once per stride            | 5.4 cm   | 9.6 cm   |
| Roll, with the sway              | 0.57 deg | 1.01 deg |
| Footsteps per second             | 2.0      | 2.8      |

Amplitudes are tied to **speed**, not to a walk/run switch, so the change
between the two is a slide rather than a jump.

The phase advances with **distance actually covered**, not with time. Walk into
a wall and the bob stops instead of cycling on the spot. It also fades out in
the air and back in on landing, over 0.15 s.

Only the camera bobs. The bean itself is the collider and stays steady, so
nothing about collisions changes.

Collisions use Babylon's built-in solver, not a physics engine. The ground and
four invisible walls at the platform edge are solid. Without those walls you
would walk off and fall forever.

**`moveWithCollisions` reads the mesh's world matrix, not `mesh.position`.**
The simulation step runs before the render, so the matrix is a frame stale
unless you call `computeWorldMatrix(true)` first. Skip it and gravity pushes the
player upward and walls stop working.

Speeds and sizes live in `src/player/PlayerController.ts` and
`src/player/createPlayerBean.ts`.

## Shadows

Five kinds, each paid for only where it shows:

| Kind              | What casts, onto what                                     | Where                                 |
| ----------------- | --------------------------------------------------------- | ------------------------------------- |
| Sun, Low and High | houses, doors, chimneys, bridges, trees, lanterns, player | a fixed 48 m box round the player     |
| Sun, Far          | the same, and trees out to 150 m                          | three cascades to 150 m               |
| Moon              | the same casters, in black                                | the same box or cascades, at night    |
| Mountains         | the island itself, onto everything                        | the whole island, from a map          |
| Firelight         | the house the player is in, and the player                | only while standing inside that house |

**The sun and the moon share one light and one shadow map** (`SkyLight`,
`SkyShadows`). It is the sun's until the last of the daylight is gone, 3 degrees under
the horizon. There its strength is 0, and there it becomes the moon's, so nobody sees
it turn. The moonlight then grows until the sun is 9 degrees under. A map is a whole
extra render of every caster, so none is drawn on a night with no moon. It is redrawn
every frame while it lights anything — never every second frame, which was tried and
turned down.

They used to have a light and a map each, and took turns by switching
`shadowEnabled`. Every switch gave every material a new shader. Measured at 1600 by
900, each the first time in a session:

| First time     | WebGPU, two lights | WebGPU, one light   | WebGL2, two lights | WebGL2, one light   |
| -------------- | ------------------ | ------------------- | ------------------ | ------------------- |
| Nightfall      | 3,260 and 969 ms   | none over 34 ms     | 235 ms             | none over 34 ms     |
| Sunrise        | 1,186 ms           | none over 34 ms     | 40 ms              | none over 34 ms     |
| Waking at 7:00 | 1,700 ms           | 130 ms, in the dark | 300 ms             | 123 ms, in the dark |

Those were measured by moving the clock. In a sunset left to run at its own speed on
WebGPU, the slowest frame went from 1,856 to 36 ms.

The time of an ordinary frame did not change: 4.3 and 4.4 ms in the street at noon,
4.8 and 4.6 ms at night.

**The moon's shadows are black**, where the sun's let 58% of the light
through. The sun's are filled in by a bright sky; the moon's by the night
sky's glow, which the ambient light already carries. With no moon shadows at
all, moonlight came through every roof and lit the rooms inside a pale blue,
and the fire was not the only light in a house at night.

### Low, High and Far

Low and High are one shadow map, 512 or 1024 across, over a **fixed 48 m** box
centred on the player (`shadows/nearSunShadows.ts`). Not auto-fitted: refitting
resizes it as casters come and go, and sharpness pops as it does. Trees join
the map as they come within 32 m.

Far is Babylon's `CascadedShadowGenerator` (`shadows/farSunShadows.ts`): three
1024 maps, sharp near the eye and coarser out to 150 m, stabilised so edges do
not swim as the view turns. Trees cast within 150 m on Far
(`Forest.setShadowRange`). The box the casters must fit in is ours, 190 m
round the player; left to Babylon it grows to hold every house on the island,
and the depth precision near the eye goes with it. `SkyShadows` keeps the
casters and hands them to the new generator when the level changes.

| Draw calls, sun up | High | Far   |
| ------------------ | ---- | ----- |
| Village from 80 m  | 395  | 907   |
| In among houses    | 762  | 1,272 |

**The cascades are built with no camera.** Babylon keys a shadow generator by
the camera it was given, and one given the player's camera casts nothing in the
fly camera or the mini-map. With none, it follows whichever camera draws.

### Mountains shade the valleys

The terrain is not in any shadow map: it is too big, and a 150 m map cannot see
a mountain 2 km away. Instead a worker (`light/terrainShade.worker.ts`) sweeps
the height grid at 8 m, 385 × 385 cells, from the side facing the light, and
works out each cell's **shade height**: the height below which that spot is in
the terrain's shadow. One visit per cell, 2 to 6 ms.

**On a bigger world only a window goes to the GPU.** The whole world is swept,
so a mountain far off still shades the valley, and the window 385 cells a
side round the player is cut out and sent. It moves when the player is 256 m
from its middle, which leaves 1,280 m of shade ahead, past the farthest fog.
Today's island is one window, which never moves.

It runs again when the light has moved half a degree, about every 2 real
seconds, and the answer goes to the GPU as a texture packed two bytes a height
(about 590 KB). `TerrainShadePlugin`, on every standard material, dims **only
the directional lights** below that height, fading over 4 m, the way the cloud
shadows do — so a tree's own shadow fades inside a mountain's. Against a brute
force march through the grid, the sweep agrees at 98.5 to 99.6% of points,
with 0 to 10 in 10,000 wrongly shaded. `WetGround` asks the same map on the CPU,
so puddles do not glint in a valley the sun cannot reach.

### Firelight shadows

`FireShadows` puts a 512 cube map on the one firelight: six pictures, one each
way, filtered with Poisson sampling, the only soft filter a cube map has. It
runs **only while the player stands inside the house whose fire is lit**, and
draws only that house — walls, roof, door, shutters, hearth — and the player.
Inside the hall that is 114 more draw calls (6 × 19); outside every house it
is none. From outside, the walls hide the room anyway.

**The light's `shadowEnabled` stays on for the whole game; only the map's
drawing stops and starts.** Outside, it draws an empty list once
(`REFRESHRATE_RENDER_ONCE`), which clears it: no shadow lands anywhere,
and nothing is drawn after that. Inside, it is redrawn every frame. While the
game loads it draws the first house (`drawForLoading`), so the pipelines that draw
casters into it are built then too.

**The map's `renderList` holds every house and never changes; what is drawn goes
through `getCustomRenderList`.** Babylon takes a light's shadow out of the shaders
when that list is empty (`PrepareDefinesForLight`), which is the same as switching
`shadowEnabled`, with no word about it. The list used to be emptied outside, so
whatever was built out there, the ground's patches and the stones, needed a second
shader inside. The first house stopped the picture for 909 ms on WebGPU; now walking
in at a door has no frame over 34 ms.

Switching `shadowEnabled` instead gave every material the firelight reaches a
new shader the moment the player stepped through a door. The browser builds
each new pipeline on its graphics thread, one at a time, with Windows' shader
compiler: 86 to 270 ms each, and the game waits. Measured at 2560 by 1440 on
WebGPU, with the browser's shader disk cache off:

| Walking into the weavers' house | Worst frame | Time frozen | New pipelines |
| ------------------------------- | ----------- | ----------- | ------------- |
| Shadow switched on at the door  | 1,779 ms    | 3,538 ms    | 24            |
| Shadow on from the start        | 46 ms       | 46 ms       | 2             |

The cost moved to loading, behind the loading screen. Outside, the extra shadow
lookup on every lit pixel measured nothing: the frame time did not change when the
shadow was switched on and off.

Inside a house, its own fire is the one lit, even with a neighbour's nearer
through the gable wall.

### Traps, all silent

- **`shadowGenerator` does not import its own scene component.** Without
  `import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent"` the
  shadow maps are never rendered. No error, no warning, no shadow.
- **An unlit material cannot receive a shadow.** `disableLighting = true` skips
  lighting entirely, so shadows simply do not land on that surface. It costs
  nothing to set and gives no warning.
- **A caster must be registered.** `receiveShadows` on the ground does nothing
  on its own.
- **`bias` is a fraction of the shadow map's depth range, not a distance.**
  Leave `shadowMinZ` and `shadowMaxZ` undefined and Babylon falls back to the
  active camera's, here 0.1 to 2000 — which turned a bias of 0.0008 into **1.6
  metres** of offset. A directional light also starts at the world origin, which
  is underground, so its shadow camera has to be parked up-sun of whatever it is
  meant to be shadowing. The firelight sets its own, 0.05 to 9 m.
- **Switching a light's shadows on or off recompiles** every material that
  light reaches, the first time each way. The sun does it at dawn and dusk, and
  the firelight the first time the player walks into a house.

## World map

**`M` opens a painted map of the whole island**, with an arrow for where you
stand and which way you face; `M` or `Esc` closes it. Scroll to zoom, drag to
move. It opens centred on you and zoomed in, and zooms out to the whole island.

The game is **paused** while it is open. Opening it lets go of the mouse — the
same thing that pauses the game on `Esc` — and closing it takes the mouse back
inside the key press, which is the only moment the browser allows it. The
pause menu keeps out of the way while the map is up.

**It is painted ahead of time, in the browser's idle moments** once the
loading screen has gone (`paintInSlices`, a row of pixels at a time). It is
0.4 to 0.6 s of work, and done in one go on the first opening it froze the
page for that long. Opened before it is finished, the rest is hurried in
10 ms slices and the screen says "Drawing the map…". Measured in Chrome on an
RTX 4050 laptop, the first opening on either world: a 381 to 633 ms block
before; after, no frame over 64 ms even when hurried, and the same picture.

It is a flat map on old paper, painted from the island itself, once. The
roads are drawn on it as a
mapmaker would: each run cased in ink, the country roads brown and the
village street stone grey, laid **under** the houses and trees so the symbols
sit on top of them (`drawMapRoads`).

- the sea in a blue-green wash, with ripples ruled round the shore at every
  3 m of depth, and the coast as a thin ink line
- hills and mountains shaded in sepia as if lit from the north-west, drawn
  steeper than they are so gentle ground still reads, with snow caps left pale
- rivers inked in blue, every house as a little roofed block, every tree as a
  crown, every bridge as a plank
- a double ruled frame, a compass rose and a scale: 500 m on today's
  island, 2 km on the Crescent

The picture is framed on the middle of the height grid (`mapFrameOf`). On a
map whose pixel is several metres, the fields it is painted from are sampled
every 8 m, and a river anywhere in a sample's square still counts.

The coast is drawn from depth over steepness — the distance to the waterline —
so it is a couple of pixels wide everywhere. Drawn from depth alone, the gently
sloping beaches made it a brown band 25 m wide.

**Names are text over the picture, not painted into it**, so they stay sharp
and the same size at any zoom: the village and the five hamlets, the three
rivers half way along their courses, and the mountains. On the Crescent also
the Wheatlands, the Spine, the Saltmarsh, the Sound and the Long Spit, from
the design plan's map. The mountains and these have no names anywhere else
in the game; the map's are in `mapLabels.ts`. The map waits for the
Crescent's dens as well as its coarse ground, and marks every one.

## Mini-map

Bottom-left, 180 px square, **first person only**. Pressing `C` for the fly
camera removes it entirely. The menu's Performance section chooses 3D or 2D.

**In 2D it is a piece of the map `M` opens** (`FlatMap`): 150 m to each side of you, three
times that while `T` is held or high in the air. North is always up, as on the big map, and
the arrow turns. No second camera draws the world, and the piece is painted again only when
you move or turn. It appears once the big map is painted, about 7 seconds after loading.

The rest of this chapter is about the 3D one.

It is a real second camera, not a drawing, so it shows real geometry and real
lighting — but it draws **into its own texture, 20 times a second**, and that
picture is laid into the corner of every frame in one draw (`MiniMapPicture`).
It has **two poses**:

| Pose     | Where                                   | Shows                          |
| -------- | --------------------------------------- | ------------------------------ |
| Default  | 14 m behind you, 9 m up, pitched 33 deg | Your back and the ground ahead |
| Hold `T` | 90 m straight overhead                  | 90 m of ground, flat           |

**On the broom it goes overhead by itself** over 15 m up, and back under 10 m. From behind,
it showed ground 370 m ahead of a high flier, or only fog. It hangs over the ground and
not over the flier, so a storm's mist does not cover the map.

Releasing `T` slides it back. The slide takes 0.35 s, eased at both ends, and
runs on the fixed step so it takes the same time at any frame rate.

Pitch is **derived**, not configured: it is whatever angle points the camera at
you from wherever the pose puts it. Move the pose and the aim follows.

Orthographic in both poses. A map wants a constant scale, and it means the two
poses blend by sliding numbers with no change of projection part way through.
Zooming out overhead is done by widening the orthographic box, not by climbing.

The map is **player-up** — it rotates so the way you face is always screen up.
That is one line: the camera's yaw is your yaw, which both keeps it behind you
in the chase pose and, overhead, points your heading up the screen.

On top sits a small 2D canvas carrying the frame, the compass letters and the
sun and moon markers. React owns that element and nothing else; the render loop
paints it directly. Putting it in React state would re-render the overlay at
frame rate.

**Any camera that writes `rotation.z` needs `updateUpVectorFromRotation = true`,
and so does any camera looking straight down.** Babylon refreshes a camera's up
vector only when `rotation.z` _changes_, baking in the yaw and pitch of that
moment. The head bob's roll settles to exactly zero in mid-air, which froze the
player camera's up vector and rolled the horizon 25 degrees as soon as you
turned. Both the player camera and the mini-map camera set this flag.

**A camera looking straight down needs it too.**
Babylon defaults it to `false`, which builds the view matrix against the fixed
world up of `(0, 1, 0)`. Straight down makes that parallel to the view
direction, so which way is up on the map falls out of floating point noise: the
map drifts by tens of degrees and flips as you turn.

The compass ring squashes by `sin(pitch)`. A tilted camera foreshortens the
ground into an ellipse, and a flat circle of letters would not line up with it.
Overhead the squash is 1 and the ring is round.

**Cost: about 55 draw calls, 20 times a second** — a third of a frame's worth at
60 frames a second. As a camera on the list it redrew itself, and its own copy
of the halo pass, every frame. The compass canvas is repainted with each new
picture, so the two always agree.

**A render target culls nothing.** Given no mesh list, Babylon's
`RenderTargetTexture` draws every enabled mesh on its camera's layers, however
far outside the view: the first version drew 144 to 263 draw calls per picture.
`ViewBoxFilter` hands it only the meshes inside the map camera's box.

**That list goes through `getCustomRenderList`, never `renderListPredicate`.**
The predicate empties the target's `renderList` and fills it again, and Babylon
watches that array: each time it goes from empty to full, every mesh in the
scene is marked light-dirty, and every material rebuilds its settings on its
next draw. Measured at 2560 by 1440 on WebGPU, in one tab, switching back and
forth:

| Mini-map list         | fps | Frame gap, p95 | Frame with a new map picture | Other frames |
| --------------------- | --- | -------------- | ---------------------------- | ------------ |
| `renderListPredicate` | 67  | 26.2 ms        | 24.2 ms                      | 11.2 ms      |
| `getCustomRenderList` | 90  | 13.6 ms        | 12.1 ms                      | 10.3 ms      |

Twenty slow frames a second was the steady stutter while playing.

The map's pixel size lives in `MINI_MAP_SIZE_CSS` and must match
`.overlay__minimap` in `overlay.css`.

## Assets and where they came from

All CC0, public domain, no attribution required. Credited anyway.

Most of what is on screen is built in code: the grass, the sky, the sun and
the moon, the houses and the trees. What is downloaded is made by the Blender
scripts in `tools/blender/` from Poly Haven scans:

| Files                    | Made from                                                          |
| ------------------------ | ------------------------------------------------------------------ |
| `public/textures/ground` | `sparse_grass`, `rocky_trail_02`, `sand_01`, `rock_face_03`        |
| `public/models/barrel*`  | `oak_veneer_01`, the oak of the staves and heads; the rest is code |
| `public/models/crops*`   | nothing downloaded: shapes and colours are code                    |
| `public/models/bed*`     | nothing downloaded: shapes and colours are code                    |

Two sources were tried and dropped, worth knowing before reaching for either
again. **Poly Haven has no buildings**, and its trees are film assets:
`island_tree_01` is 60 MB of geometry for one tree, about 1.9 million vertices.
For game-scale models, Quaternius via [poly.pizza](https://poly.pizza) is the
one that fits: five buildings and two trees came to 6.7 MB in total.

A photographed HDR sky was tried and removed. A photo has its own sun baked in,
so it cannot move with the clock, and keeping it meant switching off our own
sun, glare and god rays to avoid showing two. The procedural sky keeps all of
them and costs nothing to download.

The woodcutter's body, skin, eyes, brows and hair are from MakeHuman's system assets
(CC0), made with the Blender add-on MPFB 2.0.18. His beard and his clothes, and everything in
his yard, were made here in code.

## Layout

```
src/core/      engine, fixed-step loop, frame pace, fast drawing, stats, inspector
src/scenes/    scene factories
src/world/     grass, clock, day/night cycle, sun and moon, the world's edge
src/world/terrain/   the island, its height grid, the sea, and rivers/
src/world/terrain/patches/  the ground's levels of detail, built round the player
src/world/sky/       the sky, the clouds, their weather and their shadows
src/world/rocks/     loose stones
src/world/models/    models made in Blender: the GLB reader, levels, thin instances
src/world/barrels/   the barrels by the houses
src/world/bed/       the player's bed
src/world/forest/    the forests of both maps
src/world/farm/      broken ground, and crops/: what is sown in it and how it grows
src/online/    playing with one friend: the link, the codes, the shared clock and deeds
src/player/    the bean, its camera, controls, collisions, footing on the ground
src/player/flight/  the broom: how it flies, the wind and lightning on it, its two models
src/minimap/   the mini-map: a second camera and its decorations, or a piece of the painted map
src/systems/   gameplay systems (empty)
src/ui/        React overlay + the bridge
src/assets/    glTF / KTX2 assets (empty)
tools/blender/ the Blender scripts that make the downloaded art
public/        what those scripts made: ground textures, models
```
