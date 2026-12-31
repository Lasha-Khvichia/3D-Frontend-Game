# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this game is

A 3D fantasy game in the spirit of Stardew Valley: farming, building, seasons,
villagers and a day/night cycle, played in first person in a browser rather than
top-down in 2D.

The first of that gameplay is the fields: three crops to sow, water, reap and
eat, a bed to sleep in, and a broom to fly on. The rest of what is built is the
world it runs on — ground, grass, sky, sun and moon, a player who walks and
jumps, and the loop and settings around them. Treat new work as foundations for
a long, systems-heavy game, not as one-off scenes.

## Commands

| Command                | What it does                          |
| ---------------------- | ------------------------------------- |
| `npm run dev`          | Dev server on http://localhost:5173   |
| `npm run build`        | `tsc --noEmit`, `check:saves`, build  |
| `npm run check:saves`  | Every save example loads, bad refused |
| `npm run typecheck`    | Type check only                       |
| `npm run format`       | Prettier write                        |
| `npm run format:check` | Prettier check                        |

**There is no test runner and no ESLint.** `npm run build` (which runs
`check:saves`) plus `npm run format:check` is the whole automated gate. Do not invent `npm test`. On a Windows checkout with
`core.autocrlf=true` every file is CRLF on disk and `format:check` flags all of
them; the repository itself is LF. Check style with
`npx prettier --check . --end-of-line auto` there.

To verify game behaviour without a GPU, build a throwaway harness with
`vite build --ssr` and run it in Node against Babylon's `NullEngine`. Two traps:
output the bundle **inside the project directory** or Vite externalises
`@babylonjs/core` and Node cannot resolve it, and NullEngine has no `_gl`, no
`OffscreenCanvas`, no 3D textures, and hard-codes `getHardwareScalingLevel()`
to 1. Delete the harness afterwards.

Pictures come from headless Chrome. WebGPU there needs
`--enable-unsafe-webgpu --enable-features=Vulkan --use-angle=vulkan
--use-vulkan=swiftshader --use-webgpu-adapter=swiftshader --no-sandbox`, and
**real time** — under `--virtual-time-budget` it draws a frame or two and stops,
which looks exactly like a broken shader. Since Chrome 159 that WebGPU fails
headless with `createBuffer ... too large when mappedAtCreation`, on both
worlds; boot on WebGL instead with `--disable-features=WebGPU
--use-angle=swiftshader --enable-unsafe-swiftshader` (shaders then compile for
over a minute). **On a machine with a real graphics card both work headless**, at
full speed: `--headless=new --use-angle=d3d11 --enable-gpu
--ignore-gpu-blocklist`, and add `--disable-frame-rate-limit
--disable-gpu-vsync` to time frames. The page must be given a false pointer
lock, or the game stays paused. To call into the running game from an evaluated script,
import the module by the address the page used (its `?t=` included, from
`performance.getEntriesByType("resource")`): the bare path gives a second,
empty copy of it.

## How the app is put together

`src/main.ts` boots the game; **`src/game/` is the only place systems are
wired**. `buildWorld` builds every system and hands each the others it needs,
through `buildLand` (terrain, player, sky and light), `buildVillage` and
`buildWeather`, and returns them all as one flat `World`.
`GameRuntime.setSimulationStep()` takes a single function, so every system's
per-step update is called, in order, from `stepWorld`. New system means a line
in the builder for its part of the world and a line in `stepWorld`. The files
were split this way because `main.ts` passed the 100-line limit.

`GameRuntime` owns the engine, the scene and the loop; nothing else creates them.
**If the engine cannot be made, the game says so.** The overlay is mounted
before the engine is asked for, so a browser that refuses WebGL (Chrome does,
for the rest of a session, after its GPU process has crashed a few times)
used to leave PAUSED on screen over a game that never existed, answering no
click. `main.ts` now publishes `startFailure` and `StartFailure` covers the
screen with the reason and what to do.

**The loading screen is HTML, not React, and holds until the GPU is done.**
It is in `index.html` with `src/ui/loading.css`, so it shows before any
script loads; `followLoadingScreen` drives it from the `loading` stat and
removes it. Animate only `transform` and `opacity` there: anything else
stops dead while the world is built. `buildWorld` is async and names its
stages between parts (`enterStage`), and `World` is its awaited return.
`openWhenReady` then waits for what arrives later, starts the loop, draws
the view every way, and reads one pixel back, **because on WebGPU a drawn
frame does not wait for its shaders**: closing on the frame left the page
frozen for 2.3 s just after. Anything new that loads after the build needs a
promise in its arrivals, or the first frame is drawn without it and its
shaders are built twice. Anything the first step changes on screen belongs
in `showOpeningWorld`, or the menu shows it wrong and Resume builds its
shaders at once. `openWhenReady` then takes one real step behind the loading screen, after the
loading frames: until a step has run, all the tools lie at the eye. While the graphics card builds shaders the whole page stops
drawing, the loading screen too, for about 4 s here; nothing on a page can
draw through that.
`FixedStepLoop` runs game logic at a fixed 60 steps per second and renders as
often as the browser allows. **All gameplay logic belongs in the simulation step**,
never in `runRenderLoop` and never tied to frame time.

`GameRuntime.setFrameUpdate` is the one exception, and it is presentation only:
once per drawn frame, after the steps, it places the camera between the last
two steps (`SmoothedEye`) and turns it by the mouse, and places the sea's waves
at the same moment (`presentWorld`). Anything new the player
watches move smoothly at speed — a carried item, a mount — needs the same: record
its last two steps and draw between them, or it judders on any screen that is
not exactly 60 Hz.

The frame budget is **60 frames a second, 16.7 ms**. `AutoResolution` lowers the
resolution to as little as 70% while frames run slow, and tries to climb back; README
"Frame rate" has the measured costs of every pass. Most of a frame is JavaScript
preparing draw calls, not the graphics card: fewer meshes drawn is the best saving.

**The menu's Performance switches are not graphics settings** (`FpsSaver`,
`applyFpsSavers`): no preset touches them, and each works at once. Fast drawing and Skip
unseen shadows are on and must change no pixel: compare pictures with them on and off
after changing how anything is drawn. A setting of the engine, not of the world, reaches it
through the `GameRuntime` that `main.ts` gives `bindSettings`. **Never use Babylon's `maxFPS`**, which shakes on
fast screens; `FramePacer` holds the pace.

Pause is pointer lock: the game is paused whenever the browser does not have the
mouse. The menu is a left drawer with **two levels**: big leaning names
(`menuSections.ts`), then one section's rows (`OpenSection`). A settings
component renders rows only — its name and its wrapper belong to the menu. The
leaning band behind it is wider than the drawer, which hides what runs past its
sides; nothing readable leans except those names. **The game is called Ember
Days**, written in three places: the tab title and the loading screen in
`index.html`, and the head of the pause menu (`PauseMenu.tsx`). A rename
changes all three. The tab's icon is `public/ember-days-icon.svg`, a simple form of the
logo made for 16 pixels. **A refused lock must never be silent** — the menu stays up either way,
so `reportPause` publishes the browser's reason and the pause menu prints it
under the title, above the fold. Swallowing it looks exactly like a game that
will not start. **The world map is painted in idle slices after loading**
(`paintInSlices`; steadily while the 2D mini-map waits for it), never in one go, and React must be told when it arrives
(`subscribeToWorldMap`): read once on opening, it left the first press of `M`
on a paused game with nothing on screen. The world map (`M`) uses the same rule — it lets go of the mouse to
pause, and hides the pause menu while it is open. Pausing freezes the simulation, keeps rendering, and resets the loop
accumulator so menu time does not replay as a burst of steps.

**Paused, nothing moves and nothing sounds.** What runs outside the step is
stopped by hand: rain and snow move by 0 seconds, `ParticleFreeze` (in
`GameRuntime`) sets every particle system's `updateSpeed` to 0, `CloudPass`
stops tracing, and `SoundScape` suspends the `AudioContext`. Anything new on
real time or in a before-render check must read `readPaused()` and stop too.

## Rules that fail silently if broken

**Import Babylon by deep path, never the package root.** `@babylonjs/core/scene`
is 700 KB; `@babylonjs/core` is 2.3 MB+. There are currently zero root imports —
keep it that way.

**Babylon features that need a side-effect import to exist at all.** Without them
the API is simply absent or does nothing, with no error and no warning. The four
in use:

| Import                                                            | Enables                                               |
| ----------------------------------------------------------------- | ----------------------------------------------------- |
| `@babylonjs/core/Collisions/collisionCoordinator`                 | `moveWithCollisions`                                  |
| `@babylonjs/core/Meshes/thinInstanceMesh`                         | every `mesh.thinInstance*`                            |
| `@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent`    | shadow maps rendering at all                          |
| `@babylonjs/core/Culling/ray`                                     | `scene.pickWithRay`, which otherwise throws           |
| `@babylonjs/core/Shaders/postprocess.vertex` (and `ShadersWGSL/`) | the vertex shader an `EffectWrapper` looks up by name |

**A material's effect and the effect a mesh is drawn with are different
objects.** `material.getEffect()` returns whatever was last bound, which is often
not the instanced variant the mesh actually uses. Check
`mesh.subMeshes[0].effect.defines` instead — reading the wrong one reported a
working shader plugin as missing.

**Picking needs a predicate here, always.** Everything solid in this game is
invisible, unpickable or both, and Babylon's default pick filter wants enabled,
visible _and_ pickable — only the ground passes. Pass
`(mesh) => mesh.checkCollisions && mesh.isEnabled()` and picking matches the
world the player collides with. **Given a predicate, Babylon stops checking
`isEnabled` itself**, while collision still does — leave it out and a house
hidden by distance stops a ray the player would walk straight through. A scratch scene also needs `StandardMaterial` imported or picking
degrades to bounding boxes: hits come back with `faceId -1` and no `pickedPoint`.

**Never send a whole instance buffer when part of it changed, and never one run
from the lowest changed index to the highest.** On a torus-shaped buffer that
run becomes the whole buffer whenever the change crosses the wrap-around: the
grass sent 12.8 MB a step that way, 846 MB a second at a sprint, and it was the
game's worst stutter. Store by blocks and send each changed block
(`grassSlots.ts`).

**Fast drawing plays kept commands again, and Babylon does not notice everything**
(`src/core/keptDrawing.ts`, WebGPU only). A thin-instance buffer replaced by another while
playing goes through `setInstances`, and a changed triangle count through
`setDrawnCorners`. Never call `thinInstanceSetBuffer` a second time on a mesh, or write
`indexCount`, yourself: WebGPU throws the whole frame away, or draws the old count with no
error. Particles are never kept (`neverKeepParticles`), because they are drawn into two targets.

**A render target culls nothing.** A `RenderTargetTexture` with no mesh list
draws every enabled mesh on its camera's layers, however far outside its view.
Give it a frustum-tested list through `getCustomRenderList` (`ViewBoxFilter`),
**never `renderListPredicate`**: the predicate empties and refills the
target's watched `renderList`, and Babylon marks every mesh in the scene
light-dirty each time it goes from empty to full. With the mini-map doing that
20 times a second, every material rebuilt its settings and those frames took
24 ms instead of 11 — the game's steady stutter.

**Ground mist finds Babylon's fog line by its exact text.** `HeightMistPlugin`
replaces `float fog=CalcFogFactor();` (GLSL) and `var fog: f32=CalcFogFactor();`
(WGSL) through a plugin key starting with `!`, which Babylon applies as a
regular expression after its includes are expanded. If a Babylon update
rewrites that line the mist silently stops: the shader compiles and nothing
matches. Check the mist after upgrading Babylon.

**Detaching `VolumetricLightScatteringPostProcess` does not stop its occlusion
pass**, which lives in `camera.customRenderTargets`; take it off that list too.
And **an effect layer's `camera` option does not stop it being merged onto
every camera's picture**: switch `isEnabled` before each camera draws. Both
passes redraw the whole world, silently, for nothing on screen.

**The god rays' ratio must be two numbers, never one.** Given a single
number, `VolumetricLightScatteringPostProcess` sizes both its tracing pass and
the step that lays the rays over the finished frame by it — so at 0.5 every
pixel went through a half-size buffer whenever the sun was near the view, and
the whole screen blurred and turned to blocks. `{ passRatio, postProcessRatio }`
traces small and composites at full size.

**`thinInstanceGetWorldMatrices()` caches its answer.** Reading it before and
after a change returns the first snapshot twice and reports that nothing
happened. Read it once, after the change.

**A thin-instance mesh with a count of 0 is drawn once anyway**, as a plain
mesh at the origin: `hasThinInstances` turns false. Disable a mesh whose
instances are all gone; never just set the count to 0 (`ModelInstances.redraw`).
**With an `instanceColor` buffer keep the count at 1 even while disabled**: loading
makes every mesh ready, and at 0 it asks for a shader that does not compile, then
builds the real one while playing (`WindowGlow`, `Wildflowers`, `CropBatch`, `BoarHerd`).

**Babylon winds its front faces the opposite way to the usual right-handed
rule.** Measured against `CreateBox`: on all twelve of its triangles the cross
product of the wound edges points _into_ the box. Hand-built geometry wound the
other way is invisible from the side you want and solid from the side you do
not, with no error. If you write raw `VertexData`, check it against a box.
**Never judge winding from a screenshot.** An inside-out convex shape has the
same outline as a solid one and reads as solid by eye — every loose stone was
drawn inside out for two rounds after a winding was "fixed" by looking. Put a
red, unlit ball inside the shape and render it: the ball shows through only
when the winding is wrong.

**Every custom shader is written twice, GLSL and WGSL.** The engine picks
WebGPU wherever the browser has it. Babylon can translate GLSL for WebGPU, but
only by downloading two compilers from its servers at run time — so the sky's
shaders exist in both languages, line for line alike, and a change to one is a
change to both. A material plugin must also say it speaks WGSL
(`isCompatible`), or on WebGPU it **silently does not attach**; the trees
stood still there until their wind was written in both.

**A one-channel raw texture sampled black.** `RawTexture.CreateRTexture` for
the footprint map gave 0 from every read, on WebGL, with no error from
Babylon or the browser; the same data as RGBA worked at once. Use RGBA for
raw data textures here. **A raw texture also does not repeat unless told to**
(`wrapU`, `wrapV`): the whole sea once read a single texel, with no error. And
**WGSL only allows `textureSample` from uniform
control flow** — read a texture inside an `if` with `textureSampleLevel`, or
WebGPU refuses to compile the shader while WebGL says nothing.

**Changing `baseColor` in a material plugin does nothing to most materials.**
A standard material multiplies `diffuseColor` in afterwards, so only a
material whose colour is in its vertices (the ground) follows `baseColor`.
Snow went white on the ground and stayed brown on every roof. Change
`diffuseColor` as well.

**Never scale a mesh unevenly for the first time while playing.** Babylon gives an
unevenly scaled mesh a shader of its own, so one loaded at scale 1 and then stretched
freezes the first frame it is seen (the bucket's water: 100 ms). Scale it evenly, or
stretch it when it is made.

**A material told to cut by hand never cuts by its picture.** Set
`transparencyMode = MATERIAL_ALPHATEST` yourself and the cut reads the material's own
alpha: brows and beard were solid sheets. It needs `useAlphaFromDiffuseTexture = true` too.

**`RegisterMaterialPlugin` only reaches materials created after it.** The cloud
shadows, mountain shade, lamp light and ground mist are registered at the top
of `main.ts`, before the terrain; register later and everything already built
goes without, with no error.

**A shadow generator given a camera casts nothing in any other view.** Babylon
keys generators by camera, and the cascades once built with the player's
camera left the fly camera and the mini-map with no shadows. The sun's
cascades and the fire's cube map are built with none.

**A single sheet of geometry has no back.** A wall is a solid box so its inside
face renders normally, but a roof is one surface: without
`backFaceCulling = false` you stand inside and see sky through it. Leave
`twoSidedLighting` off — it is physically right and looks wrong, because nothing
shines up at a ceiling and the underside comes out pure black.

**React and the game talk only through `src/ui/bridge.ts`,** one way: the game
publishes stats, React sends commands. React state must never be written at frame
rate — the mini-map decoration canvas is deliberately passed through the bridge
as a raw element and painted by the render loop for exactly that reason.

**Babylon collides with both sides of every face on a mesh that has a
material.** `AbstractMesh` passes `!!subMesh.getMaterial()` as "test back faces
too", so a player who gets inside a visible mesh finds a wall in every direction
and cannot move — and sees straight through it, because inside faces are not
drawn. Colliders here are invisible and **carry no material**, which makes them
one-sided: from inside, every way is out. Give a collider a material and that
safety is gone, with no error.

**Clone a colour before giving it to a material that is written to every step**
(`leafColours.ts`). Babylon keeps the object itself: the season once wrote into the
kind's own summer colour, and every tree stood in autumn after a second of play.

**Never set the player's height directly.** Anything that moves them up or down
— the terrain lift, the downhill snap — goes through `moveWithCollisions`, and
if something stops that move short, the feet stay where it left them. Setting
`position.y` onto the ground drops the player through whatever lies in between;
that is how half of all walks into a stone ended inside it.

**`moveWithCollisions` reads the mesh's world matrix, not `mesh.position`.** The
simulation step runs before the render, so call `computeWorldMatrix(true)` first
or gravity pushes the player upward and walls stop working.

**Any camera that writes `rotation.z`, or looks straight down, needs
`updateUpVectorFromRotation = true`.** Babylon otherwise refreshes the up vector
only when `rotation.z` changes. Both the player camera and the mini-map camera
set it.

## Systems worth knowing before you touch them

**Every tree is a tree of the forests** (`src/world/forest/`, guide there), the 44 round the
village too (`villageTrees.ts`; their places are `treePlacements()`). The shapes, barks, leaf
sheet and far pictures come from Blender (`tools/blender/trees/`, guide there): change `FORMS`
and `FOREST_SHAPES` together. Look for another Blender render on the machine before starting one.
Only trunks are solid.

**The leaf sheet is numbers, not a colour**: red and green the light, blue the bare twigs, alpha
each leaf's turn to fall. `LeafSheetPlugin` cuts it (`leafSheetCode.ts`, GLSL and WGSL), so its
material must stay `MATERIAL_OPAQUE`. The season raises the cut-off (`leavesLeft`). Any help for
thin leaves far away must shrink with the share still hanging, or far trees keep them all winter.

**Making a Babylon mesh is expensive.** Build one set of raw arrays, never many meshes to merge.

**Tree wind is a material plugin** (`src/world/trees/WindMaterialPlugin.ts`) on
the standard material, so lighting, shadows and fog keep working. It is written in
GLSL and WGSL (`windVertexCode.ts`): change both. Leaf and wood strengths must keep
the same bend and sway or leaves slide off their twigs. **Each instance must be a whole tree**:
its foot is `finalWorld[3]`.

**The forests are a function of the place**, planted a 64 m plot at a time round the player and
never stored. `woodShareAt` is the one rule
of where they stand: the trees, the ground's colour, the grass, the flowers, the map and
the picture from the air all ask it, so never work it out a second way. Trees are meshes
to 60 m and pictures of themselves past it, one draw call a shape and level. **Two levels,
not three**: draw calls cost more here than triangles. The 32 nearest trunks are solid
(`TrunkBlocks`), and boars go round them. Anything new that stands or is built in the wild
must ask `forest.trunkWithin`, or `treeMayStandNear` before the forests exist.

**`WorldEntity`** (`src/core/WorldEntity.ts`) is the base every world object
shares: an `id` getter and `dispose`, and deliberately **no `update`**. Every
system needs different context to advance, and forcing one signature on all of
them is the rigidity a shallow base exists to avoid.

**Grass is two patches** (`src/world/Meadow.ts`), dense underfoot and sparse to
the horizon, both running `GrassField` with different numbers from
`grassLayout.ts`. One patch cannot do both: dense grass must stay small, and a
small patch ends in a hard edge with bare ground beyond it.

**Grass** (`src/world/GrassField.ts`) is 200,704 thin instances of one 5-vertex
mesh in one draw call. Never rewrite all transforms in a frame — the patch is a
torus, so moving it rewrites only the blocks that entered it, and blades are
stored block by block so every change goes to the GPU as a few short runs
(`grassSlots.ts`). The breeze animates the **shared blade mesh**, so all
instances move for free; per-blade wind would need a vertex shader. Grass only
bends for meshes registered with `addPusher()`. Each blade's own shade is hashed in the vertex
shader from its root, `finalWorld[3]` (`GrassTintPlugin`): per-blade looks belong
there, never in the instance buffer, which would mean uploads.

**The mini-map is not a camera on the list.** It draws into its own texture 20
times a second (`MiniMapPicture`) and that picture is laid into the corner of
every frame. `scene.activeCameras` holds only the view, and the code that
means "the view" reads `activeCameras[0]`. **It can also be 2D** (`FlatMap`): a piece of
the map `M` opens, north up, painted only when the player moves. The loading frames draw
the 3D one whatever is chosen, or switching later builds its shaders while playing.

**The scene has 3 lights, and a material takes 4.** Ambient, the sky's, and the single
firelight that moves to whichever hearth the player is nearest — or the hearth
of the house they stand in. A standard material only considers four at once,
so a fifth light would silently stop one of the others being used. Move the
shared light rather than adding another. **Lanterns and lit windows are not
lights** (`src/world/nightLights/`): `NightLights` puts the 32 nearest into
`lampField` each step and `LampLightPlugin` adds their light in every standard
material's shader. A lamp on a wall stops at that wall's face, and inside a
house every other lamp stops at its walls, or the rooms glow from the street.

**A fire can be out** (`Hearth.isLit`, turned by `VillageFires.tend`, `E` at the
hearth). Its light goes to `intensity` 0 through `Hearth.glow` and stays that
house's light: never disable it or move it to a neighbour. Anything new that a
fire does must ask `isLit`.

**The firelight casts shadows only inside its own house** (`FireShadows`): a
cube map is six renders, so it runs only while the player stands in the house
whose fire is lit, and draws only that house and the player. **Its
`shadowEnabled` is never switched**; outside, the map is drawn once empty and
left. Switching a light's `shadowEnabled` (or anything else that changes
material defines) while playing gives every material it reaches a new shader,
and the browser builds the pipelines one at a time on its graphics thread,
86 to 270 ms each: the door froze the game for 3.5 s. Decide such things at
load, and change what a map draws instead. **Never empty a shadow map's
`renderList` either**: Babylon then takes the shadow out of the shaders, which is the
same switch with no word about it. Fill the list once and choose what is drawn through
`getCustomRenderList`.

**The sun and the moon are one light with one shadow map** (`SkyLight`,
`SkyShadows`). It changes hands only where its strength is 0, the sun 3 degrees under
the horizon. With a light each, taking turns, the first nightfall froze WebGPU for 4 s.
Never give them two again, and keep that strength at 0 where it turns. What the map draws is
chosen by `ShadowCasterFilter`: a mesh of many copies always counts, and in the loading
frames everything does. The map is
redrawn every frame while it lights anything; **never every second frame** — Nick turned that
down. Far shadows are cascades out to 150 m (`src/world/shadows/`), and trees
cast within whatever range the level has (`Forest.setShadowRange`).

**Mountains shade the valleys from a map, not a shadow map**
(`src/world/light/`): a worker sweeps the height grid at 8 m for each cell's
shade height whenever the light has moved half a degree, and
`TerrainShadePlugin` dims only the directional lights below it, like the cloud
shadows. Anything on the CPU that needs sunlight at a point (the puddles'
glint) asks `TerrainShadeMap.lightAt`.

**The growing year is one curve, read afresh every step**
(`src/world/seasons/`): `seasonLook(totalHours)` gives leaves, turn, blossom,
fall, dryness, dormancy and flowers, all eased between dates so a clock jump
never snaps. Leaf colour is **one material per kind** (`leafColours.ts`), a
bare tree is **fewer twigs drawn and a higher cut-off** (`leavesLeft`), the grass's
colour is the **five vertices of the shared blade**, and wildflowers are
**hashed from the square of ground** they stand on, like a grass blade. Frost
is not on that curve: `frostAt` reads the temperature, the cloud and the sun,
and `frostSurface(material)` must be called by hand for a surface to take it,
next to `snowSurface`.

**A merged mesh comes back with its world matrix frozen.** Right for scenery,
wrong for anything hung on a hinge: frozen means the parent can turn all it
likes and the mesh will not follow, with no error. Call `unfreezeWorldMatrix()`
after parenting a merged mesh to something that moves.

**The ground's textures are ratios, not pictures** (`src/world/terrain/groundDetail/`).
Each texel of `ground-colour.webp` is how much lighter or darker it is than its
surroundings, and multiplies the vertex colour, so the palette, the seasons and
the far ground are untouched. Which of the four layers lies where comes from four
shares per vertex (`terrainSurface`, vertex data `groundSurface`), worked out by
the same three rules as `terrainColour` (`onShore`, `rockShare`, `roadCover`):
change one and change the other, or a texture disagrees with its colour. The
skirts copy the shares too. Nothing is read past `FADE_TO` (150 m). The strips are
built in Blender by `tools/blender/build_ground_textures.py`; their layer order is
the shares' order. **Babylon's WebGPU engine mipmaps only layer 0 of a texture
array** — the rest stay empty and far ground draws black, with no error — so on
WebGPU every level is built on the CPU, in a worker (`decodeGroundStrip`; 2.8 s on
the main thread), and `loadGroundStrip` writes it over the top.
Creating the array with `generateMipMaps: false` and a `mipLevelCount` does not
work: WebGPU then allocates one level and rejects the uploads. Use one texture
array per strip, never one texture per layer: the ground's material is near the
sixteen samplers WebGL2 promises.

**The island is one height function sampled into a grid**
(`src/world/terrain/`). Nothing reads the function after that: the mesh, the
player's feet, the grass, the trees and the stones all read `HeightGrid`, which
splits each cell along the same diagonal the mesh does. Read the function
instead and feet sink into hillsides or hover over them. **The grid is tiles
of 512 m grown from a plan** (`landPlan`, `buildGroundTile`, workers in
`TileWorkers`), and nothing ever writes to it. Every change to the
ground is a step in `shapeSample` that reads only the sample itself and the
plan, rounded to 32 bits after each step: a pass over the whole grid, or a
step that reads a neighbour's finished height, makes tiles disagree at their
edges and with the plan the rivers were measured on. The tiled ground is
bit-identical to the old single array; keep it so. **On a bigger world most
tiles are never grown unless the player goes there.** Loading grows only
`keptTiles` (the settlements' country and every river's tiles); the patch
tree's 1 km roots are grown as the player nears them (`RootSlot`), after the
workers have grown their tiles. Anything that reads the whole land at once
reads the coarse 8 m ground (`grid.coarse`, a promise, or `landOverview`),
never every tile: reading them all grows them all on the page, with no
error, just a long freeze. Anything built once at the start must stay
inside the kept tiles.

**The Crescent is behind `?world=crescent`** (`src/game/chosenWorld.ts`);
without it the game is today's island, bit for bit, and must stay so until
the Crescent is playable. Its land is a painted 16-bit PNG
(`public/terrain/crescent-height.png`: 16 m a pixel, centimetres above
−100 m, row 0 the north edge) read with the browser's `DecompressionStream`,
turned into a distance-to-coast field and joined to today's coast
(`landInside`). **Every grid carries its extent** (`grid.extent`: corner,
columns, rows); anything that covers the whole land takes its size from it,
never from `GRID_HALF_EXTENT` round the origin. The sea, the road survey,
the mountain shade's window, the map's frame and the world's edge already
do. Check a change against both worlds: the island must keep its
fingerprints, and the Crescent must still build. **The land past today's
island gets its own stones and dens, never today's scatter stretched**:
stones a 512 m tile at a time as the player nears it (`StoneTiles`: seeded
by the tile, kept clear of its edges so no tile depends on another, spread
over steps), dens once over the whole world from the coarse ground
(`wildDens`, `coarseFooting`). Anything new scattered over the Crescent
follows one of those two patterns. Today's 2.5 km square keeps its old
scatter untouched.

**The drawn ground is not the grid.** It is a tree of patches
(`terrain/patches/`), full detail near the player and coarser further off,
built and thrown away as they move. A coarse patch can stand metres off the
true ground, so nothing may read heights from a ground mesh, and nothing may
hold one: ask `HeightGrid`. A patch is only ever swapped for its quarters, or
they for it, once the replacement is built — change that and holes open. Edges
between levels are covered by skirts hung from every patch; a patch built
without them shows the sky through the seam.

**The ground is not a collision mesh.** The player is lifted onto the grid after
every move (`src/player/terrainFooting.ts`), and the slope limit and wading
are rules on the grid (`fitMoveToGround.ts`). Putting the ground
back into Babylon's solver brings back getting stuck and invisible walls: the
solver resolving the player against the ground and a rock at once finds no way
out of the crease between them. Collision meshes are houses, trees, stones and
bridges only. Anything that picks the floor with a ray will find nothing — see
how `findLedge` falls back to `ground.heightAt`.

**Settlements sit at exactly y = 0 and the sea is at -2.5**, not the other way
round. Every house was built assuming a floor at zero; the terrain flattens each
settlement's ground to zero and eases relief away around it. Each settlement is
also unioned into the coastline, because the coast is noise. The ground's size,
fog and far plane interact: fog is linear and finishes at the render distance,
never past 1200 m, inside the fixed 1400 m far plane; and the sun and moon are
placed 1,390 m out relative to the **player**, with `fogEnabled = false`, or
walking a kilometre swings them across the sky. Do not tie the far plane to the
render distance — it would cut the sun off.

**Render distance decides what exists** (`WorldStreaming`). Babylon's fog is
radial, so past the render distance nothing can be seen in any direction, and
nothing is kept there: no ground, no stones, trees and houses switched off.
Stones exist only within 250 m and are rebuilt identical from their shapes;
house trim is hidden past 150 m. **What holds state is disabled, never
disposed** — a door left open must still be open when the player walks back.
Anything built and disposed as the player moves must come off the god-ray skip
list (`SunGodRays.forgetExcluded`), which is searched for every mesh, every
frame. A new teleport must call `WorldStreaming.prime` or it lands the player
among stones not built yet.

**Rivers are planned before any ground is grown**
(`src/world/terrain/rivers/`, `landPlan`): every hill first, then each river
measured on the ground the rivers before it left. Each tile is grown already
cut, and a river only ever lowers the ground. Three rules hold the
water in its channel, and each was a visible bug without it: the level is the
running minimum of the ground **across the whole width** (down the centre line,
a river on a slope floats over its downhill bank); the water may fall **at most
7 degrees** (or it leaves a spring as a tilted sheet); and each edge of the water
sheet **steps out until it meets dry ground** (a 4 m grid dips below the water
just past the channel). The river surface between grid points is **blended,
never the nearest sample** — nearest jumped half a metre per step and tripped
the wading limit in mid-stream. Crossings are a share of the river's length
**on land**. Springs are separate rock plus an unlit black block, because a
height map cannot hold a cave, and must start on level ground or the arch ends
up in a trench.

**The overview camera lies about the island.** From kilometres up with a 0.1 m
near plane, the depth buffer cannot separate land from the sea 2.5 m below it
and the sea bleeds through as blue patches. That is the camera, not flooding —
check heights numerically before "fixing" the terrain.

**The sky is three spheres round the eye, at fixed distances**
(`src/world/sky/`): the sky at 1,398 m, the sun and moon at 1,390 m, and the
veil the clouds are laid in at 1,300 m, all inside the 1,400 m far plane. That
order is what puts a cloud in front of the sun and behind a mountain; move any
one of them and a cloud goes behind the sun or in front of the land. The domes
must stay out of the glow layer and the god-ray pass, or they black the sun
out of both — and the halo, being added after the picture is finished, is
dimmed by hand (`CelestialGlow`) or it shines through overcast. **Only the sun and the
moon bloom.** The glow pass switches on only while one of them is near the
view, so anything else emissive that bloomed — a lantern's glass, a lit window,
the aiming mark — flared up when you faced the sun and went out when you
turned away. Every other mesh is drawn into the pass black: it still hides a
halo, it never makes one. Do not use Babylon's include list for this — a mesh
left off it is not drawn at all, and the mountains stop hiding the sun.

**Clouds are traced at reduced resolution into a target, then laid in.** The
march (`CloudPass`) runs before the scene is drawn, for the first active
camera, and blends into the last frame by camera rotation alone — valid only
because clouds are kilometres away. Their shadows are a plugin on every
standard material that dims directional lights only. **The shadow shader and
`cloudShadeAt` are one formula in two places**: if they disagree, the halo
dims where no shadow falls. Weather runs on **real seconds**; a game day is
twenty minutes.

**The sky is painted in the simulation step, and the step does not run while
paused** — which is whenever the menu is open, and from the moment the game
loads until the first click. `Sky` paints once when built; anything that moves
the clock from the menu must call `sky.repaint()`, or the sun and the light
move and the sky's colour, halo and stars stay behind until the player resumes.

**Every inhabited place is in `settlements.ts`**: the village on its street and
five hamlets of three cottages. Hamlet houses are not cheaper copies — same
`buildHouse`, same doors and fires. Each settlement carries a `clearance`, and
that is the only way the terrain knows to lay level ground for it and the stone
scatter knows to keep off it.

**Houses are built from code, not loaded** (`src/world/houses/`). A house is
rows of solid boxes with the openings left out. That shape is deliberate: boxes
are thick enough that a sprinting player cannot cross one between two steps, and
have no sloped face for the solver to slide the player up. Downloaded glTF
houses failed on both counts, and that is why they were removed. Keep walls at
least 0.2 m thick. The wooden floors are one mesh for all houses (`buildFloors`), 2 cm over
the ground with no collision: what lies on a floor lies at `FLOOR_TOP`.

**Sloped collision meshes are safe because of the slope limit.** The roof is a
solid wedge behind a sheet that carries none, and stones are one smooth mesh
that is both what you see and what you hit. `standableGround.ts` casts one ray
down and refuses anything past 48 degrees on meshes, as the grid slope does on
the ground; too steep is _not ground_ rather than blocked. Roofs are 37 degrees
and must stay under the limit. A staircase of small boxes is wrong for any
slope: **the player's ellipsoid is 0.4 m in radius, so on centimetre steps it
rests on corners rather than faces**, and slides and wedges between them.

**Babylon's solver has no step.** Sliding along a vertical face removes all the
forward motion, so a 6 cm lip stops a sprint dead. `stepOver.ts` retries a
blocked move from 0.4 m up, and that retry must only land somewhere
`isStandable` agrees with, or it becomes a way to stair-step up a rock face.
It also casts three rays forward at step height and refuses the step if one
hits: `isStandable` says yes when nothing is under the body's middle, and the
round body always gets a little further from 0.4 m up, so a sprint
stair-stepped onto a 0.9 m barrel.

**A wall is not a floor** (`fallPastWalls.ts`). After sliding along a face the
solver throws away any move left under 1 cm, so near the top of a jump a fall
into a wall "stopped", `isStandable` agreed, and the player hung on every
house wall for as long as W was held. A fall that came up short while moving
sideways is asked again straight down. Not when the player rose: that was a
slope carrying them, and dropping them again slides them back down it.

**A ledge needs room past it** (`findLedge`): a ray forward from just above the
top, as far as the landing reaches; a hit means no climb. The climb moves the
player without the solver, so a barrel against a wall vaulted them into it.

**Roads are painted into the ground, not laid on it** (`src/world/roads/`):
`buildRoads` runs inside `Terrain` — after the rivers, so the water and the
bridges are known, and before any patch is built, because `createPatchMesh`
asks `roadShareAt` for every vertex. **Each road is a search, not a line**:
A* over a 16 m cost grid where climbing is charged by the square of the
grade, high ground costs more than low, riverbanks cost more than open
country, and water away from a bridge is closed — which is what makes a road
bend round a hill. The staircase it returns is straightened and rounded, and
the rounded line is then **checked along its whole length** for water, because
a curve can cut a corner the corners themselves avoided. A square is sampled
for water at nine places: a river narrower than a square hides between fewer.
Roads leave the village at the ends of its street and stop outside a hamlet's
ring of cottages, which keeps them out of people's houses. The village
street's cobbles are thin instances hashed from the ground, like the grass.
**Anything scattered over the island asks `awayFromRoad` or `nearRoad`
(`offTheRoad.ts`) and is placed after the roads** — trees, stones and dens
do. `nearRoad` gives the same answer from the few squares round the place, not
from all 800 segments; use it in anything that asks often. The wood is worked out
on the first call to `treePlacements()`, never when its file loads, for that
reason: a scatter that runs at import time is told there are no roads, with no
error.

**The menus share one palette**, colour tokens on `.overlay` in
`overlay.css` (parchment, walnut, ink, brass). New overlay UI uses them, not
fresh colours. **Starting over, or playing another slot, reloads the page**
after `GameSave` has stopped writing — it saves on `pagehide`, and a reload
would otherwise write the game straight back. Anything new that is kept in
the browser outside the save must be cleared there too. **The waist** (`Waist.ts`) is a frame on the camera turned back by the
camera's tilt each drawn frame; anything worn on the body hangs from it, not
from the camera.

**Boars live at seeded dens and only near you** (`src/world/creatures/`):
`boarDens` is worked out on first use, after the roads exist, like the wood.
On the Crescent `wildDens` adds dens past the island once the coarse ground
has grown: their boars read the ground only when they wake, and `Boars`
keeps a saved death for a boar not there yet (`restoreDeaths`, `deaths`).
Only boars within 220 m step or draw; all of them are three thin-instance
templates updated in place. Combat is distance and bearing, never picking. A
blow moves the player through `PlayerController.knockBack`, which lifts them so
the air physics carry the speed — never set the player's position for a shove.
The save keeps boar deaths only; `topUpKit` gives an older save anything added
to the starting kit since.

**A villager's day is worked out, never stored** (`src/world/people/`, guide there).
`taskAt` says what he does from the hour and the weather, first rule that fits; `Villager`
walks him there over the village's own grid (`WalkGrid`: a new thing standing in the village
goes into it in `buildPeople`, or he walks through it). After a clock jump, or 200 m off, he
is simply there. He opens and bars only his own door, and who is outside is judged by the
house's walls, never by the line of its door. **Everybody shares one skeleton**
(`body/joints.json`, written with the model by `tools/blender/villager/`): no joint is
turned at rest, so poses are plain turns, and an old `joints.json` beside a new model tears
him apart. Every garment is a layer over linen that never comes off (`OUTFITS`): Nick's
rule is that nobody is ever naked, and the beard is a part of its own because it is to
grow and be trimmed. New movements put hands and feet where they belong with
`Figure.reach`, and what a hand carries follows the hand, never a path of its own.

**The clock never wraps, and nothing must be told that it moved.** Sleeping
(`goToBed`, `DayNightCycle.wakeAt`) only moves the clock; the weather, the snow and
the crops catch up on the next step. Anything new that passes with time must be
worked out the same way, or a night slept leaves it behind. The bed (`src/world/bed/`)
is in `cottageEast`; its block is as high as the walls, because from anything lower
the climb reaches the wall's top. The bed's mesh exists before its model arrives and is
forced into the loading frames (`drawEveryWay`): anything else first seen indoors
needs the same.

**What the player carries is one flat array** (`src/items/`): the bar, the bag,
the off hand and the belt are ranges of it, so one rule moves anything
anywhere. `Carrying` owns both the slots and what is drawn in the hands, and
tells React only when something moves — never every step. Held meshes are
**parented to the camera**, which is what gives them the between-step smoothing
for free, and they must be kept off the god rays' occlusion pass or they blot
out the sun. **A carried lantern is not a fifth light**: it goes into
`lampField` like every other lamp, with its place written each step.

**Rendering groups: 0 is the world, 1 is drawn over it, 2 over that.** Group 1
holds the aiming mark (`TillTarget`), which would otherwise be buried in the
grass; group 2 holds what is in the player's hands, so nothing is ever drawn
over them and they cannot clip into a wall. Each group clears depth before it
draws, which is the whole point — and why nothing that should be hidden by the
world may go in either. **The hoe aims, it does not reach underfoot**: the
ground is found by marching the look against the height grid
(`lookAtGround`), and a look beyond 1.5 m is pulled back to 1.5 m on the same
bearing.

**Broken ground is the first thing the clock cannot rebuild**
(`src/world/farm/`). Everything else — weather, snow, wet ground, seasons — is
a function of the date and is never stored; a tilled square is not, so
`tilledField` keeps it and the save carries it. Soil is **thin instances, not
painted into the terrain**: the finest terrain vertex is every 4 m and a farm
square is 1 m, so there is nothing to paint on, and no patch has to be rebuilt
while the game runs. Adding a grass blocker while playing goes through
`GrassBlockerGrid.add` and `Meadow.refreshArea`, never `setBlockers`, which
rewrites all 200,000 blades.

**Crops are saved as deeds, not as growth** (`src/world/farm/`, guide in its
README): square, kind, hour sown, hours watered. `CropField` replays the weather
from the sowing, so walking, sleeping, the menu's clock and a load must all give the
same field: never store growth, and never let `passHour` read anything but its
arguments. Crop numbers are in `cropKinds.ts`; after changing one, simulate several
years of weather before trusting it. `workTheField` decides what `E` does by what is in
hand. **`topUpKit` gives each thing once** (`given`, in the save): seed that is used up
must not come back. A model's stages and levels are named in both `build_crops.py` and
`cropModels.ts`.

**Models made in Blender reach the game as one GLB per object**
(`src/world/models/`): every detail level in one file, meshopt-compressed,
written by a script in `tools/blender/` together with WebP textures in
`public/models/`. The game reads the GLB itself (`loadModel`), not through
Babylon's glTF loader, which would add about 270 KB gzipped; the reader
refuses anything `bake_model.py` does not write. The meshopt decoder is
Babylon's own copy, bundled, never fetched. glTF to the game: mirror Z,
textures with `invertY: false`, and `invertNormalMapX = true` on the bump.
`ModelInstances` draws a model as one thin-instance mesh per level and gives
every copy the level its distance needs; the **Model detail** setting
multiplies those distances (`MODEL_REACH`). A model arrives after the world is
built: its colliders and grass blockers must exist before it, and go if it
never arrives. **Barrels** (`src/world/barrels/`) are the first: never in
front of a door or under a window's open shutters, and each block's back
reaches the wall, because a gap behind a round block traps the player.

**Every rock is two meshes**, built only near the player: a smooth one to look
at, with no collision, and an invisible upright prism to bump into
(`createRockCollider.ts`) — plumb sides, level top, no material. A smooth rock made a bad solid: the solver slides the
player along a curved face, downward, and with the ground out of the solver
nothing caught them, so they sank under the stone's edge and were trapped.
Stones are grown up from the ground under each vertex, so their rim is buried on
every side of a slope and no gap shows under them.

**Grass keeps out of objects by their real shape, never by a rectangle**
(`GrassBlocker`): a stone's outline where it leaves the ground, a trunk's
circle, a house's walls, each fading grass back in over 35 cm. Anything new
that stands on grass needs a blocker, or blades grow up through it.

**Nothing pushes the player sideways unless the player asked.** The solver has
no friction, so gravity on a slope slides you. `PlayerController` restores x and
z after a move that was grounded and had no horizontal input.

**`C` flies a camera; the player stands still** (`src/player/FlyCamera.ts`).
It moves on the step and is drawn between steps like the eyes, turns by
`PlayerController.takeTurn`, and stays within 150 m of the player, because
the world is only built round them. Pause is pointer lock there too. What is
drawn over the world (rendering groups 1 and 2: the hands, the aiming mark)
must carry `EYES_ONLY_LAYER`, or it floats through walls in the fly view.
The eyes in turn never draw the player's body (`OWN_BODY_LAYER`): they glide
between steps and the body stands at the newest, so at a high travel speed
the eyes fall a metre behind it and watch it run ahead.
**The eyes and the fly camera draw to different targets** whenever the god
rays are attached (their texture, not the screen), and WebGPU needs a pipeline
per material per target. One frame through the fly camera once the world is
ready (`attachPlayer`) builds those behind the menu; without it the first `C`
froze for 1.1 s. Any new camera needs the same.

**Deep water is swum, not waded** (`src/player/Swimming.ts`). Past
`MAX_WADE_DEPTH` strokes replace the legs, jumps and gravity; the move still
goes through `moveWithCollisions` and `settleOnGround` lays the bed under the
feet. Shift dives, never Ctrl: Ctrl+W closes the tab and no page can stop it.
The sea is waded for 25 m (`SHELF_WIDTH`), then swum. **The world's edge is
100 m inside `grid.extent`, never a distance from the coast** (`WorldEdge`):
a limit measured from land closes the water between two islands. From 900 m up it is 5 km
further out, over a floor of air. Changing
the seabed also moves the river beds at their mouths by a few centimetres.
**Under water is fog numbers only** (`src/world/UnderwaterFog.ts`): start, end
and colour, swapped in for the view's draw and put back after it, plus in the
sea a shell of murk that hides the sky (it shares the sea floor's material,
or the first dive would build a shader). Never change
`fogMode`, `fogEnabled` or a `backFaceCulling` on a dive — each makes new
shaders or pipelines, and the dive freezes like the door did.

**The broom replaces the legs, not the rules** (`B`, `src/player/flight/`, guide
there). `BroomFlight` moves through `moveWithCollisions` and `settleOnGround`; the
weather reaches it only as `air` (`blowOn`), a function of the clock. **The player can
now be 4,200 m up**, so nothing may take their height for the ground's: the shadows
(`aimShadows`), the grass (`grassEye`), the wet ground and the mini-map each did.
Three gears (`broomSpeeds.ts`): W 13 m/s, Alt 40, Alt+Z or Alt+X the rocket at 340 (X
because the NVIDIA overlay takes Alt+Z). At that speed the grass and the snow's shape fade
out (`NearDetail`) and `airCushion` holds it over the ground: anything new laid out round the
player must ask `NearDetail.shown` or work within a budget. Everything that costs health goes through
`hurtPlayer`, which ends the flight; falls and crashes are `knockHarm`, on foot too. Lightning
is moved to a flier over 45 m **before** it is told to the sky and the sound
(`drawLightning`). `WorldEdge.windAt` turns a flier back before the swimmer's line.
Set the field of view through `PlayerController.setFieldOfView`, never on the
camera: speed widens it every frame.

**The weather has two answers** (`weatherAloft`). `weather.state` is on the ground under the
player, `weather.aloft` where they are: over the clouds no rain, no fog, half the wind.
What belongs to the world registers with `addListener`; what the player sees, hears or
feels with `addWatcher`. The wrong one snows on a flier over the clouds, or lets the
grass stand still under a storm.

**Clouds are flown into** (`sky/`). The veil has two places in the drawing order, behind the
land from below and in front of it from above: every see-through mesh takes its
`alphaIndex` from `seeThroughOrder.ts`. The clouds' targets must clamp. Nothing may differ
from the old view under 240 m: Nick likes the sky as it is. The land below is a picture on
a dome (`src/world/overview/`), because the real one ends at 1,200 m.

**Warm air rises and cold air sinks** (`src/world/warmth/`, guide there). Each house has two
layers of air (`RoomAir`), moved by its fire, door and shutters; `AirHere` is the air at the
player's face and feet; `BodyWarmth` is what it does to them. Ask `airHere`, never
`weather.temperature`, for how warm it is where the player stands. All of it is a function
of the clock and is not saved, but for the player's own warmth. **The night's cold in the
hollows is not in the weather on purpose**: put there, it would change every winter's
snow. Cold never takes health under 20 (`Health.wear`), and does not go through
`hurtPlayer`. A particle system with a colour of its own needs `color1` clear, or each
particle is white for its first frame. Large messages go through `ui/notices.ts` only.

**A resolution change comes before the drawing** (`FrameRunner`): after it, WebGPU throws the
whole frame away.

**The sea's waves are one formula in three places** (`src/world/water/`):
`SeaWaves`, `waterGlsl.ts` and `waterWgsl.ts`. Change one and change all, or
the swimmer floats off the water. Their size is a function of the date
(`seaHeightAt`), never stored. **`waterSurfaceAt` has two answers**: the
terrain's is the still level, and `WinterGround`'s has the waves in it. Anything
that floats asks the second, and tells sea from river by the first. Waves are
held to 0.42 of the depth (`shoreRules`), which is what keeps a storm off the
land. Rivers draw before the sea and keep their depth, or the sea's sheet
shows through them; a new see-through surface needs its place in that order
(`alphaIndex`: veil 0, rivers 0.4, sea 0.5, rain 1). Rings and wakes are a CPU
simulation round the player only (`RipplePool`); a boat or an animal that
should stir water calls `stir`. `WaterPlugin` is attached **by hand**
(`waterSurface`) to the sea's and the rivers' materials, like the wet ground:
a new water material without that call is a flat sheet, with no error.

**Phase 8 (nature through the year) is done**: blossom, autumn colours,
falling leaves, bare winter broadleaves with the pines still green, grass
colour by season, wildflowers in spring and summer, and frost on cold
mornings. Phase 9 (done) is saving and the forecast: the clock, a held
weather and the player's place are kept in the browser, and tomorrow's weather
is read ahead from the same functions of the date.

**Two can play** (`src/online/`, guide there): one invites, the friend visits, over WebRTC data
channels (UDP) with no server of ours. Two codes swapped by chat join them. The host's clock
rules (`DayNightCycle.follow`, `isLed`), and with it the sky, the weather and the snow.
`SharedDeeds` finds what was done by comparing, so nothing reports to it; **anything new that is
saved and belongs to the world must be added there**, or a guest does not see it. Nothing that
arrives is trusted: every message has its check in `friendMessages.ts`. Raise `PROTOCOL` when a
message changes. A guest's own save is written once and then never during the visit, and going
home reloads the page. Test it with two Chrome windows, and once with a minute between the codes.

**The village is phased.** Phase 0 (done) is bare shells. Phase 1 (done) is
stone and timber on the walls, placed on the wall segments so it can never cover
an opening, seeded from each house's name so the village never changes between
loads. Phase 2 (done) is working doors and shutters in
`src/world/openings/`: doors open by walking into them, `E` works shutters, `F`
bars a door from inside or bolts a window. Phase 3 (done) is fireplaces, chimneys, fire
and smoke, in `src/world/fire/`. Each phase builds on `houseShapes.ts` and
`houseBlueprint.ts` rather than replacing them.

**Time is one number.** `TimeOfDay` holds the hours since midnight on 1 January,
Year 1, and never wraps. The date, the season, the sun's yearly path, the moon's
phase and the stars are all worked out from it (`src/world/calendar/`). Never
keep a second count of days or seasons: it will drift. The calendar is the real
one — real months and lengths, 365 days, no leap years, seasons as whole months
(spring is March to May). A game day is 20 real minutes; the game opens at 10:00
on 1 March.

**The weather is a function of time** (`src/world/weather/`): worked out
afresh every step from the date and hour, never stored, so the same moment
always has the same weather — which is what makes a forecast and a save
possible. Never keep weather state that the date cannot rebuild. `dayPlans.ts`
decides each day from Kyiv's records (a wet/dry Markov chain, bright or grey
skies, rain spells, fog and mist mornings, purple days); `Weather` blends the
hours and hands its state to everything registered with `addListener` in
`src/game/` — sky colour, clouds, fog, trees, grass, smoke, rain and snow.
Anything new the weather should change implements `setWeather(state)` and is
added there. **Wind has its own spells, whatever falls** (`weatherWind.ts`):
`KIND_LOOKS.wind` is what a kind _adds_ (a storm's gusts, fog's stillness),
never the wind itself — put rain back in charge of the wind and every rainy
day is windy again. **Clouds lead the rain**: cover and darkness are the
heavier of now and three hours on (`skyLead.ts`), so a storm darkens the sky
before its first drop. After the menu moves the clock or holds a weather,
`SettingsBinder` runs `weather.update`, `dayNight.refresh` and `sky.repaint`,
because no step runs while paused.

**Rain and snow are placed by their shaders, round the eye**
(`src/world/weather/precipitation/`): three meshes of quads that never change,
wrapped each frame into a box round the player and moved on real seconds.
**Nothing falls under a roof**: the eight nearest roofs go to the shaders as
exact gables (`NearRoofs`), because a map of roof heights at half a metre a
texel is 19 cm out on a 37-degree roof and rain showed on the ceilings. A new
roof shape needs its equation in both `Shelter` and `caughtAtShaders.ts`, or
rain falls straight through it. Ground, rivers and sea come from `CatchMap`,
rebuilt on the CPU every 12 m.

**What the rain leaves behind is worked out backwards from the clock**
(`src/world/weather/wet/`): how wet the ground is comes from replaying the
last day of weather (`SoakTrail`), never from anything stored, so the same
date is always as wet and the menu's clock jump agrees with having walked
there. `WetGroundPlugin` is attached **by hand** where the ground and grass
materials are made (`wetSurface`), not registered for every standard material:
only those two show it, and the ground alone carries the puddles and the roof
test that keeps a floor dry. A new material that should show the rain needs
that call — there is nothing to notice if it is missing.

**Snow depth is replayed from 1 September, never stored**
(`src/world/weather/snow/`): an hour at a time since the ground was last bare,
at sixteen heights, so walking to a date and jumping to it agree exactly. A
window of so many days does not: a hard winter never melts, and what fell
before the window still counts. **Snow has no most** (`snowAndIceHour.ts`): it grows for as
long as it falls, 10 m in a month of the heaviest. So nothing may take a depth for small:
bounding boxes leave room through `snowRoom`, stored levels reach 32 m. The two biggest ranges keep a cap all year
(`SNOWY_RANGES`). `SnowGroundPlugin` is attached **by hand** (`snowSurface`)
to the ground, stones, houses and bridge timber; on the ground it must come
**after** `WetGroundPlugin`, whose roof test and `wetAmount` it uses. Grass is
buried through the shared blade mesh (`Meadow.setSnowDepth`). Which hours the
menu held a weather for is in the save (`HeldWeather`), because the snow is
replayed from them: ask `weather.heldDuring(hour)`, never `held` for a past hour.
Snow lies on
whichever side of a sheet faces the sky: the test flips the normal for a back
face, because a roof's ceiling and a leaf's underside carry the same normal
as their tops. Leaves pass `foliage` to `snowSurface` and take a dusting. Roofs also
carry a sheet of their own, as deep as the ground's (`snow/roofs/`), never switched off:
with no snow it draws one triangle.

**The player walks on `WinterGround`, not on `Terrain`.** It answers the
terrain's own questions, except that a river or the sea frozen at least 10 cm thick is
ground at its surface. Ice is replayed with the snow (`snow/ice/iceHour.ts`, the sea at
four depths) and drawn by `IcePlugin` from the same numbers the footing reads. Bare ice's
look alone is `bareIceShaders.ts`, in both languages. Anything
else that should stand on ice must be given the `WinterGround`, or it will wade through a
frozen river.

**Snow carries the player by their weight** (`deep/snowBearing.ts`, `deep/SnowFooting.ts`).
They walk on top of any depth, 36 cm deep in it at 75 kg, 49 cm at 148 kg. **`heightAt` is not where the
feet stand**: ask `restingAt(ground, x, z)` for a place to put the player down, or they
start inside the snow. Nick's rule: "can not get through" never means "can not walk on
it". Only a wall far higher than the feet, or a load on a freezing body, stops anybody, and
then a message says why (`weighDown.ts`). Every new item needs its `kilos`.

**Snow has height, and what was done to it is stored** (`snow/deep/`, guide in
`snow/README.md`). Four places must agree on how high it stands: `standsOn`
(`bootPrint.ts`, for the CPU), the standing sheet's shaders (`standingSnowGlsl`
and `Wgsl`), the raised far ground (`snowGroundGlsl` and `Wgsl`, by
`snowHold.ts`), and the rim where the two meet (`snowSizes.ts`). Ask
`snow.standsAt` for the snow as it is now, `depthAt` for what fell there.
`PressedSnow` holds metres gone and metres piled, each **counted up from a
clock** (`filled`, `settled`): read and write only through `at` and `edit`, never
the raw levels. A shovelful is a volume: what `take` removes is what `heap` lays
down. **Size any list of texels from the reach it covers**: one too short reads as
no number, every comparison is false, and a heap grows without end. The hoe and
the boars ask the snow too; anything new that stands on the ground must decide
whether it stands on the snow.

**Snow indoors is pieces, not a depth** (`snow/indoors/`), but for what a shovel throws
there, a heap that `HeapMelt` melts: boot prints and what
blows in at a door, one thin-instance mesh drawn from the first frame even when
empty, or the door would build its shaders and freeze the game. Anything else
that should know where a foot landed listens through `SnowGround.onBoot`.

**Lightning lights the sky and the fill light, never the sun or the moon**
(`src/world/weather/storm/`). Their lights cast shadows, and there is no
fifth light to spare. Strikes are hashed from each real second of storm, so
they too are a function of the date. The flash goes through
`dayNight.light.setFlash` and shows when the clock next paints; no step runs
while paused, so `Lightning` puts a flash out from a before-render check or
the sky stays lit behind the menu. Bolts are drawn 1,150 m out, scaled to
their true size, and can show in front of a mountain further off than that.

**Sound runs on real time every drawn frame, not in the step** (`src/audio/`),
and stops dead while paused: a 0.1 s fade, then the `AudioContext` is
suspended, which holds scheduled sounds too. Footsteps are the exception to
real time: `StrideTracker` hears them in `stepWorld` and `GroundSurfaces`
names the ground for them. **Anything new laid on the ground needs its line in
`GroundSurfaces.at`, before the soil is asked**: `growsAt` says yes under a road,
and every road sounded like grass. **Any ray down from the player must leave out their own
body** (`mesh !== bean`): it is solid too, and deep snow and stones sounded like wood. Nothing plays until the player clicks or presses a
key — browsers keep an `AudioContext` suspended until then. Every sound goes through
its group's channel (`SoundMixer`), `UnderwaterHearing`, the master gain and then the
limiter; one connected straight to the destination escapes the volume settings and can
clip. **Connect a new sound to `channels[group]`, never to `hearing` or the master**, or
its slider does nothing, with no error, and it may stay sharp when the player dives.
The weather and water channels lead to the weather bus, which dips under thunder; what
happens in the water goes to `splashes`. A group's 100% is the balanced loudness and the
most there is: never let a slider go past it. Judge "under water" by the
camera, never by `eye`, the middle of the body. **Sounds are balanced
by measured loudness (LUFS), never by comparing gain or peak**: a steady hiss
is far louder than a click of the same peak, and rain set that way hurt at 10%
volume. A walking step is about −35 LUFS, a downpour −25, thunder at most −14;
render a new sound in an `OfflineAudioContext`, K-weighted, and measure it
against those before it ships. Wiring is in
`src/game/buildSound.ts`. **Something done once is a deed**: a line in
`deedRecipes.ts`, its group in `deedGroups.ts`, a cut rule in `takeNames.ts`, and a call to `sound.deed`, or a
listener in `hearDeeds.ts` where the world does it. The menu's click has an
`AudioContext` of its own (`listenForMenuClicks`), because the game's is
suspended while the menu is open. **Every sound has two forms: a recording
wherever a file exists** (`src/audio/recorded/takes/`, not in git: the ElevenLabs
terms forbid sharing the files, and this repository is public), **and the made
sound, which must stay as the fallback.** A new sound needs both, and a name in
`takeNames.ts`: one cut into single sounds (`play`) or one that goes round
(`LoopMix`). Never loop an MP3 as it is: it is padded with silence, so
`makeLoop` trims it and lays its end over its beginning. Check a new file's cuts
before using it: `cutRule` (`takeNames.ts`) decides where one step ends and the
next begins, and loose ground is easily cut into half steps. House creaks are heard **only inside a house's
walls** (the footprint), not under a roof's eaves (`Shelter.covers`).

**Anything see-through in the sky needs its `alphaIndex` below the veil's 0**
(discs -2, glare -1): a disc dimmed by cloud is see-through, and without one it
is drawn last, over the cloud that hides it. The moon's light on the land goes
through `SceneLighting.moonlight`, never at full strength from `moonUp`.

**Anything drawn behind the cloud veil must be dimmed by `behindClouds`**
(`src/world/sky/skyThrough.ts`): stars, the sun and moon discs, the glare.
Fog thins the drawn clouds out (`cloudsShown`) and rain a little, and the
clouds no longer drawn must still cover what lies behind — without it a night
storm is starry and the sun a white dot in a storm. Halos, added over the
finished picture, take `throughClouds` instead. **Storm clouds are held back
from full cover** by a fifth of the darkness (`CloudWeather`), or a storm is
one flat sheet; the shadows share that cover, so change it in one place. A
storm's base hangs lumpy (`stormBase`); keep that lift, plus its 0.07 fade,
under `SHADOW_HEIGHT`, or the clouds and their shadows stop matching.

**Sun and moon are real astronomy** (`celestialPath.ts`, `calendar/solarYear.ts`):
latitude 45 degrees, the sun highest at 13:00 all year, day length following the
date. Sky colours are two keyframe tables in `timeOfDayKeyframes.ts`, keyed by
**the sun's height, not the hour** — a winter sunset is at 17:17 — and blended
from the morning table to the evening one across the day. Edit the tables, not
the code that reads them.

**Settings are one-way**: the menu writes `settingsStore`, `SettingsBinder` pushes
into the running game, nothing writes back. Bump `STORAGE_KEY` when a default
changes in a way a saved file must not override. Anything new with detail levels goes
into `models` in `bindSettings.ts`: left out,
it ignores the menu with no error.

**The saved game is a separate channel from the settings** (`src/save/`,
IndexedDB, three slots): the game writes it, the game reads it at boot. It
holds only what the date cannot rebuild, because everything else is a
function of the hour. **To save something new, add a section**: one file in
`src/save/sections/` made with `defineSection`, one line in `SAVE_SECTIONS`.
To change a section's data, raise its `version`, add `upgrades[old]`, and add
a real save from the build before to `src/save/examples/`. Never edit a
shipped upgrade, `fromFormat1` or an example, and never reuse a key in
`RETIRED_SECTIONS`. **A save that cannot be read is refused whole and never
written over**: the game starts new with writing off. The clock is the
header, not a section, and must be restored **where `DayNightCycle` is
built** (`buildWorld(…, savedHours)`), not jumped to afterwards, or the wet
and snow trails replay from the wrong date. Section data is plain JSON
values: the same file is exported. The
forecast (`forecast.ts`) runs the same functions of the date the day will run,
so it can never disagree with the weather that arrives.

## Layout

```
src/core/      engine, fixed-step loop, frame pace, fast drawing, stats, inspector
src/scenes/    scene factories
src/world/     grass, clock, day/night, sun and moon, shadows, the world's edge
src/world/terrain/  the island's height grid, sea, and rivers/
src/world/terrain/patches/  the drawn ground's levels of detail
src/world/terrain/groundDetail/  the photographed ground textures laid over the painted colour
src/world/sky/      the sky, the clouds, their weather and their shadows
src/world/calendar/ the calendar, the sun's path through the year, the climate
src/world/weather/  the weather: what each day brings, and what it does to the sky and air
src/world/weather/precipitation/  rain, sleet, hail and snow falling, and the roofs that keep it off
src/world/weather/wet/  what the rain leaves: wet ground, puddles and their rings
src/world/weather/snow/  snow that builds and melts, on the ground, roofs and stones
src/world/weather/snow/deep/  snow with height: prints, trenches, the shovel, what it carries, how it is drawn
src/world/weather/snow/roofs/  the snow on the roofs, as deep as on the ground
src/world/weather/snow/ice/  ice on the rivers and the sea: its growing, its thaw, its shader
src/world/weather/snow/indoors/  snow in the houses: off the boots, in at the door, and its melting
src/world/weather/storm/  lightning: when and where it strikes, the flash and the bolt
src/world/water/    the sea's waves, the player's rings and splashes, and the water shader
src/world/rocks/    loose stones
src/world/models/   models made in Blender: the GLB reader, detail levels, thin instances
src/world/barrels/  the barrels by the houses: where they stand, their blocks, their material
src/world/bed/      the player's bed: its place in the cottage, its block, its model
src/world/people/   the villagers: their day, their paths, their bodies and movements, the woodyard
src/world/warmth/   the air in the rooms, the valleys and the rising columns; dust, mist, breath
src/world/overview/ the whole land as seen from the clouds: a picture on a dome
src/world/forest/   every tree of both maps: where they stand, near trees and far pictures
src/world/farm/     broken ground; crops/ is what is sown, how it grows and how it is drawn
src/world/roads/    the roads between settlements, and the village's cobbles
src/world/seasons/  the growing year: leaf colour, bare winter, falling leaves, flowers, frost
src/world/light/    mountains shading the valleys: the worker's sweep, its texture and plugin
src/world/shadows/  the sun's shadow maps: one box on Low and High, cascades on Far
src/world/nightLights/  lanterns, lit windows, and the lamp light every material adds
src/game/      the world built and wired together, the order it steps in, and loading
src/audio/     every sound, recorded or made in code with Web Audio; footsteps/ by the ground
               underfoot, deeds/ for doors, tools and boars, sea/ for the beach, recorded/ for
               the recordings: cutting, looping, the list of files
src/player/    the bean, its camera, controls, collisions, footing, head bob
src/player/flight/  the broom: how it flies, its rocket, the wind and lightning on it, its two models
src/player/warmth/  how warm and how wet the player is, and what it feels like
src/minimap/   the mini-map: a second camera and its decorations, or a piece of the painted map
src/ui/        React overlay + the bridge
src/settings/  settings store and the binder into the game
src/save/      the saved game: slots in IndexedDB, sections, upgrades, export
src/online/    playing with one friend: the link, the codes, the shared clock and deeds, their body
tools/blender/ Blender scripts that build the game's art files, run headless; villager/ makes a person
public/textures/  what those scripts build, served as files
```

`README.md` is the deep documentation: measured costs, tuning constants, why each
number is what it is, and the traps already hit. Read it before changing a system,
and update it when behaviour changes.
