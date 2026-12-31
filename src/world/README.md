# src/world

Everything in the world: the island's ground, grass, trees, stones, rivers,
roads, houses, sky, weather, seasons and light. Each system is built in
`src/game/` and stepped from `stepWorld`; nothing here creates the engine or
the loop.

## Main flows

**A system's life.** `src/game/buildWorld.ts` builds it and hands it what it
needs. `stepWorld` advances it 60 times a second. What it shows is drawn by
Babylon every frame. Settings reach it only through `SettingsBinder`.

**How the ground is drawn** (`terrain/`).

0. The world is chosen: today's island, or the Crescent round it with
   `?world=crescent`. The Crescent's painted height map is fetched and read
   into a distance-to-coast field and a rise (`terrain/crescent.ts`,
   `readHeightPng.ts`, `paintedLand.ts`), and joined to today's coast
   (`landInside` in `islandShape.ts`). The grid takes its corner and size
   from the world (`gridExtent.ts`).
1. The springs and rivers are decided first (`terrain/landPlan.ts`): a few
   thousand samples of ground, worked out one at a time.
2. The height grid is grown in tiles of 512 m by up to four workers
   (`buildHeightGrid`, `TileWorkers`, `groundTile.worker.ts`). Each sample
   is shaped in a fixed order (`shapeGround.ts`): grown from the height
   function, smoothed on high ground, raised behind each spring, then cut by
   each river. Loading waits only for the tiles kept for the whole game
   (`keptTiles`: the settlements' country and the rivers). On a bigger world
   the workers then grow the coarse 8 m ground of all of it
   (`coarseGround.ts`), and the other tiles as the player nears them.
3. Roads are found and painted into it (`roads/`). `roadUnderfoot` says what a
   road is made of: stone where the village street is cobbled, dirt elsewhere.
4. Patches of ground are built around the player, finer near them
   (`terrain/patches/`). Each 1 km root is grown only once the player is
   within the render distance plus 256 m of it, a patch at a time, after the
   workers have grown its tiles (`RootSlot`, `growPatch`). Each vertex gets a colour (`terrainColour`) and four
   texture shares: meadow, road, sand, rock (`terrain/groundDetail/terrainSurface`).
5. Within 150 m, `GroundDetailPlugin` lays photographed textures over that
   colour. On High their bumps tilt the light too. Rain, frost and snow are
   drawn over them.
6. The textures are fetched and decoded in a worker
   (`groundStrip.worker.ts`, `decodeGroundStrip.ts`), which on WebGPU also
   builds every smaller copy (mip level) of every layer. On the main thread
   that took 2.8 s, and the page could not draw or answer a click meanwhile.
   `GroundDetail.ready` settles once a quality's strips are in.

**How the Crescent's new land gets its stones and dens** (`rocks/`,
`creatures/`). Only on a painted world; today's island takes none of this.

1. Today's 420 stones and six dens are thrown at today's island's 2.5 km
   square, as always (`scatterBoulders`, `boarDens`).
2. Each step, `StoneTiles` finds the nearest 512 m tile within the stone
   range plus 200 m that has not been done and whose ground has grown
   (`grid.holds`, which asks the workers for it if not).
3. It makes 16 tries at that tile's stones a step (`scatterTileStones`),
   seeded by the tile and kept by `roomForRock`, off the forests' trees too, until its 48 are done.
4. `Boulders` gives each new stone its grass outline, one a step, puts it in
   the grass grid and refreshes the blades round it. Then it can be built.
5. Once the coarse ground has grown, `wildDens` throws dens at the whole
   world past the island, read from the coarse ground (`coarseFooting`), and
   `Boars.addDens` puts their boars round them. Each boar is stood on the
   ground when it first wakes, within 220 m.
6. The map waits for those dens and marks them all, with the Crescent's own
   names (`map/mapLabels.ts`). The Spine's snow cap is circles in
   `weather/snow/snowCover.ts`.

**How the world map is painted** (`map/`).

1. `serveWorldMap` waits for the loading screen to go, then for the coarse
   ground and the wild dens.
2. `paintInSlices` runs `paintWorldMap` in idle moments: the fields a row at a
   time, the ground a row of pixels at a time, then roads, symbols and dens.
3. The finished picture goes to the UI (`setWorldMap`), which is told when it
   arrives.
4. `M` only says where the player stands, at once. If the picture is not
   finished, the rest is hurried in 10 ms slices.
5. The 2D mini-map is a piece of the same picture. While it is chosen the painting takes
   3 ms every 16 ms and does not wait for idle moments (`Haste`): on a busy machine those
   are so rare that the corner stayed empty for minutes.

**What the menu's Performance switches change here.**

- **Skip unseen shadows** (`shadows/ShadowCasterFilter.ts`): the sky's shadow map draws
  only what stands inside the light's box, or between it and the light. A mesh with many
  copies always counts as inside: its bounds do not say where they all are.
- **Simpler far houses** (`WorldStreaming`, `houseDistanceGroups.ts`): shutters and beams
  go past 60 m and not 150 m, bolts and door bars past 8 m and not 40 m.
- **Thinner grass** (`Meadow`, `GrassTintPlugin`): fewer blades, each wider.
- **Always on:** a window at rest is skipped by the step (`openings/ShutteredWindow.ts`).

**How a model made in Blender gets into the world** (`models/`, `barrels/`, `bed/`, `farm/crops/`).

1. A script in `tools/blender/` wrote one GLB with every detail level, and its
   textures, into `public/models/`.
2. The system that uses it (`Barrels`) builds its colliders and grass blockers
   at once, then asks `loadModel` for the GLB. The world does not wait; the
   loading screen does (`Barrels.ready`), so the first frame has it.
3. `loadModel` reads and decompresses the GLB, and turns it to the game's
   axes. `ModelInstances` makes one thin-instance mesh per level.
4. Every step, each copy gets the level its distance needs. The Model detail
   setting moves those distances nearer.
5. `modelTexture` loads its picture the way round Blender's models need it.

**The player's bed** (`bed/`). One bed, in `cottageEast`: the small cottage on the
south side of the village street, fourth from the west. `bedPlaceIn` puts it in the corner beside the hearth.
Its block is as high as the walls: from the top of a bed the player could climb onto
the top of the wall. Going to bed is in `src/game/goToBed.ts`.

**The wooden floors** (`houses/buildFloors.ts`).

1. `layFloorBoards` lays each room with boards the long way, and each doorway with two
   across the way. They are drawn from the house's name, so they never change.
2. `buildFloors` makes them all one mesh and one draw call, 4,920 triangles for 25 houses.
3. The top is 2 cm over the ground (`FLOOR_TOP`) and nothing collides with it. Anything
   that lies on a floor, like the snow off the boots, lies at `FLOOR_TOP`.

**The forests** have their own guide: `forest/README.md`. `woodShareAt` says how closely
trees stand at a place. The ground under them is painted darker (`terrainColour`), with
less grass (`terrainSoil.shadeAt`) and fewer flowers.

**The fields** have their own guide: `farm/README.md`.

**What arrives after the world is built** says so with a promise the
loading screen waits for (`src/game/openWhenReady.ts`): `GroundDetail.ready`,
`Barrels.ready`, `Bed.ready`, `CropPlants.ready`, `Forest.ready`, `Sky.cloudsReady`. Anything new that loads later needs one
there, or the first frame is drawn without it and the graphics card builds
its shaders twice. The clouds are traced once on arrival though the game is
paused, or they stay missing behind the menu. `SunGodRays.attach` lets the
loading screen draw the view with the sun's shafts both on and off.

**How cloud hides the sun and the moon.**

1. `CloudedBodies` asks how much cloud stands in front of each (`cloudShadeAt`).
2. The discs and the sun's glare are dimmed by it and drawn before the cloud
   veil (`CelestialBodies`, `alphaIndex`), so the drawn cloud covers them.
3. The halos are added over the finished picture, so `CelestialGlow` dims them.
4. On the ground, cloud shadows dim the light where they fall
   (`CloudShadowPlugin`). Under a closed sky `moonlightLeft` also takes the
   moon's light and its glow off the whole land.

**What is heard.** The world makes no sound itself. `VillageOpenings.onSound`,
`VillageFires.onTended`, `Boars.onCry`, `Farming.onBroken` and `SnowGround.onHeaped` tell a listener what
happened and where (`src/game/hearDeeds.ts`). `water/nearestSea.ts` finds how far
the sea is, and which way.

**How lying snow works** has its own guide: `weather/snow/README.md`.

**How grass is drawn.** Two patches of thin-instanced blades follow the
player (`Meadow`, `GrassField`). The season colours the shared blade, and
`GrassTintPlugin` gives each blade its own shade from where it stands. It also
thins each patch out over its last 30%, measured from the eye (`grassEye`): from
the air the patch was a green square with sharp edges. As a patch slides, `GrassMoves`
moves its blocks a few a step, the nearest first, within a budget. `NearDetail` fades
the grass and the snow's shape out over 42 to 60 m/s, where nobody can see them.

**How warm it is** has its own guide: `warmth/README.md`. The weather gives the
temperature of the open air. The houses' rooms, the hollows at night and the warm air
over the fields are worked out there.

**How the far land is drawn from the air** has its own guide: `overview/README.md`.

**The weather at two heights** (`weather/weatherAloft.ts`). `weather.state` is on the ground
under the player: the grass, the trees, the snow and the crops follow it
(`addListener`). `weather.aloft` is where the player is: over the clouds there is no rain
and no fog, and half the wind. The sky, the falling rain and the sounds follow that
(`addWatcher`). On foot the two are the same.

**How a cloud is flown into** (`sky/`).

1. The march starts at the eye, wherever it is: under the clouds, among them or over
   them (`layerSpan`). Under 240 m up nothing differs from the view on foot.
2. The veil the clouds are laid in stands behind the land from below, and in front of it
   from above (`SkyDome.placeVeil`, `sky/seeThroughOrder.ts`).
3. `CloudWeather.thicknessAt` says how thick the cloud is round a point: the broom shakes
   in it, clothes get wet, and the air rises.

**How the fire lights a room** (`fire/`). One firelight serves the whole
village.

1. Every step, `VillageFires` moves it to the hearth nearest the player, or to
   the hearth of the house they stand in, and starts the flames and smoke of
   the hearths within reach. Both start already burning, pre-warmed by
   Babylon (`preWarmCycles`): the game opens paused, where nothing rises.
2. `FireShadows` keeps the light's shadow switched on for the whole game, with
   every house in its map's `renderList` for good.
3. Outside every house, its cube map is drawn once, empty, and then left
   alone. It casts no shadow and costs no drawing.
4. Inside a house, the map draws that house and the player every frame. What it
   draws goes through `getCustomRenderList`; the `renderList` never changes.

**How the sun and the moon light the land** (`SkyLight`, `SkyShadows`). They share
one directional light and one shadow map.

1. While any of the sun is up, the light is the sun's: its direction, its colour,
   shadows that let 58% through.
2. When the last of it is gone (the sun 3 degrees under the horizon) the strength is
   0, and there the light becomes the moon's: its direction, its blue, black shadows.
3. The moonlight grows to its whole strength until the sun is 9 degrees under. At
   dawn the same happens backwards.
4. On a night with no moon the strength stays 0 and the shadow map is not drawn.

**Putting a fire out, and lighting it** (`fire/Hearth.ts`).

1. `src/game/tendFire.ts` shows the line and hears `E`, for the player who
   stands in the house, within 2.1 m of its fire, looking at it.
2. `VillageFires.tend` turns that hearth. Out: the flames are gone at once, with
   a puff of steam (`createSteamPuff`), and the light fades over about four seconds.
   Lit: flames and light grow back in about two.
3. The one firelight stays with that house and only its strength goes to 0
   (`Hearth.glow`). Nothing is switched off, so no shader is built. The room cools.
4. The smoke, the sound of the fire and the snow on the floor follow `isLit`.
5. The saved game keeps which fires are out (`fireSection`).

**Never switch a light's `shadowEnabled` while playing, and never empty its shadow
map's `renderList`.** Either gives every material the light reaches a new shader, and
the browser builds those one at a time. Walking through a door froze the game for up
to 3.5 s that way, and the first nightfall for 4 s.

**How the view looks under water** (`UnderwaterFog.ts`).

1. Just before the view is drawn, the eye is checked against the water at
   its feet (`Ground.waterSurfaceAt`). Above it, nothing happens.
2. Under it, the fog's start, end and colour are swapped for murky water:
   14 m of sight, green-blue, darker the deeper. The ground mist goes to 0.
3. In the sea, a shell of murk is put 20 m round the eye
   (`createMurkShell.ts`), because the sky takes no fog and would show
   through the water. It wears the sea floor's material.
4. Just after the view is drawn, the shell goes and the air's numbers are
   put back.

Because the swap covers only the view's draw, nothing that sets the air's
fog ever sees it, and the mini-map, drawn earlier, keeps clear air. The sea
draws both faces (`createSea`), so a diver sees the surface from below; the
river sheets already did. The surface asked for has the waves in it; whether
it is sea or river is told by the still level, because a wave stands over it.
Rain and snow are hidden from an eye under water (`isUnderWater`).

**The water's own movement** — the sea's waves, the player's rings and
splashes — is in `water/` (`water/README.md`).

**What follows the world's size.** The sea floor is centred on the
grid (`createSea`); the sea's surface follows the eye. Roads survey the settlements and 1,200 m round them
(`roads/roadCountry.ts`). The mountain shade sweeps the whole world's coarse
ground and sends a 3 km window round the player (`light/TerrainShadeMap.ts`).
The world map is framed on the grid's middle (`map/mapFrame.ts`) and painted
from the coarse ground on a bigger world (`terrain/landOverview.ts`). The world's edge is
100 m inside the grid's end; it puts a swimmer who gets there on the nearest
beach, up the slope of the distance to the coast (`WorldEdge.ts`). All the sea
inside it can be swum. A flier meets a wind over the last 80 m that blows them back
in (`windAt`). From 500 m up that line moves outwards, and from 900 m it is 5 km further
out, over a floor of air (`floorAt`). Anything new that covers the whole land takes its size from
`grid.extent`, never from a fixed half-width round the origin, and reads the
coarse ground (`grid.coarse`), never every tile: on a bigger world that
would grow them all on the page.

**Under water is numbers only.** Never change `fogMode`, `fogEnabled` or a
material's `backFaceCulling` on a dive. Each one makes new shaders or
pipelines, and the dive would freeze the game like the door once did.

**Somebody else's clock** (`DayNightCycle.follow`). In a friend's world the clock is led by theirs
(`src/online/FriendClock.ts`), and `isLed` is true. The menu, the bed and Frozen then leave it
alone. Everything worked out from the hour follows without being told.

## Who reaches what

- **The player** sees and walks on all of it. Ground textures and grass
  shading need no input.
- **The Graphics menu** sets Ground detail (Off, Low, High) and Model detail
  (Low, Medium, High), together with shadows, clouds and sun effects, through
  the settings store.
- **The aiming mark** (`farm/TillTarget`) carries `EYES_ONLY_LAYER`, so the
  fly camera leaves it out: it is drawn over the world and would float
  through it.
- **The player bumps into barrels** and can stand on them; nothing else
  changes them.
- **On the Crescent the player meets stones and boars on the new land**, and
  the map names its places. Nothing a player does changes where they are;
  only a boar's death is saved.

## Start reading

- Ground: `terrain/Terrain.ts`, then `terrain/groundDetail/GroundDetail.ts`.
- The Crescent: `terrain/crescent.ts`, then `terrain/paintedLand.ts` and
  `landInside` in `terrain/islandShape.ts`.
- Grass: `Meadow.ts`, `GrassField.ts`, `GrassTintPlugin.ts`.
- Weather: `weather/Weather.ts`, then `weather/weatherAloft.ts`.
- Warm and cold: `warmth/README.md`.
- Waves and splashes: `water/README.md`.
- Under water: `UnderwaterFog.ts`, with `src/player/Swimming.ts`.
- The new land's stones and dens: `rocks/StoneTiles.ts`, then
  `rocks/tileStones.ts` and `creatures/wildDens.ts`.
- Models: `barrels/Barrels.ts`, then `models/loadModel.ts` and
  `models/ModelInstances.ts`.

The root `README.md` explains each system in depth, with measured costs.
