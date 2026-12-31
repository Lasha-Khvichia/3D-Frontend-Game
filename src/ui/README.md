# src/ui

The React overlay over the game: the pause menu, the stats panel, the bar and
bag, the world map, prompts and notices.

## Main flows

**The game and React meet in one place, `bridge.ts`.** The game publishes
stats; React sends commands. React state is never written at frame rate.

**The browser tab** shows the game's name and its icon, both set in the head of
`index.html`. The icon is `public/ember-days-icon.svg`: the logo's fennel flower, drawn
simply enough to read at 16 pixels, a dot for each month and a colour for each season.

**The loading screen** is not React. It is plain HTML in `index.html` with
its own stylesheet (`loading.css`), linked from the page head, so it shows
at the first paint, before any script. A brass dial looks onto a village by
the sea while a day passes: sun and moon on one turning wheel, the sky
fading dawn, day, dusk and night, windows lighting, smoke rising. Every
moving part animates `transform` or `opacity` only, which the browser runs
off the main thread, so it keeps moving while the world is built.
`followLoadingScreen.ts` (started by `mountOverlay`) writes the stage and
the bar from the `loading` stat, picks one key from `controlsList.ts` as the
tip, and fades the screen out and removes it when `loading.done` is set or
the game cannot start. An error while loading (an `Error` the page did not
catch) is said in place of the stage, or the screen would sit on its last
stage for ever, like a slow load. The palette is the menus' own, repeated in the sheet
because it loads before any script.

**The pause menu** is a drawer with two levels: the section names
(`menuSections.ts`), then one section's rows. At its top stand the game's
name, Ember Days, and "Paused" under it. A settings component renders
rows only. A save that cannot be kept is said under the title, like a refused
mouse (`saveRefused`).

**The Sound section** is one slider for each line of `volumeRows.ts`: the main volume,
then the groups of sounds (`src/audio/README.md` says what is in each).

**A click is heard** for every button and slider pressed: `mountOverlay` starts
`src/audio/listenForMenuClicks.ts` on the whole overlay, so a new control needs
nothing of its own.

**Saves** (`SavesSettings.tsx`): one card per slot (`SaveSlotCard.tsx`) with
the game's date, place, time played and when it was saved, and its buttons
(`SlotActions.tsx`): Play or New game, Export, Delete, Import file. Delete
asks twice (`useTwoClicks.ts`, which "Start over" uses too). The slot being
played offers no Play and no Import. Every button is a command; only the game
touches the saves.

**Graphics** (`GraphicsSettings.tsx`): Quality preset, render resolution, auto
resolution, sun effects, shadows, clouds, ground detail and model detail. Each row writes the
settings store; `SettingsBinder` carries it into the game.

**Performance** (`PerformanceSettings.tsx`, its rows in `fpsSaverRows.ts`): switches that
make the game faster, each with a line saying what it changes. Those that leave the
picture as it is come first. Under them stands the choice of a 3D or 2D mini-map. A new
switch is a line in `fpsSaverRows.ts` and a key in `FpsSaver`.

**The fly camera's hint** (`FlyHint.tsx`): one line of its keys at the
bottom, while `C` has the camera out and the game is not paused.

**The world map** (`WorldMap.tsx`) may open before the picture has arrived: it
says "Drawing the map…" and `subscribeToWorldMap` tells it when to show it. It
lays the picture the game painted under
the names and your arrow. The picture says where its middle is and how far
it reaches (`centreX`, `centreZ`, `halfExtent`), because a bigger world is
not centred on today's island. Each name carries its kind, and its look is
the class `is-<kind>` in `overlay.css`: settlement, river, mountain, and on
the Crescent region (the Wheatlands, the Saltmarsh, the Long Spit) and sea
(the Sound). A new kind needs a rule there, or it is written plain.

**The controls list** (`controlsList.ts`) is written by hand and shown in the
menu. It names what each key does on land, in deep water and on the broom (`B`).
Add a key there when you add one to the game.

**The line at the bottom of the screen** (`InteractionPrompt.tsx`) says what a key
would do just now, such as "E put out the fire". The game chooses the words
(`workTheGround` and what it asks) and sends them with `publishPrompt`, only when they
change. `E` has several jobs: the fire looked at, the bed, shutters, a bucket at
water, then the field. In the field the line also says how far a crop has grown and
whether it needs water.

In the air the same line belongs to the broom (`broomWords` in
`src/game/rideBroom.ts`), before anything `E` could do: its keys on the first flight,
"B: catch yourself on the broom" in a fall, and warnings about lightning, a wind too
strong to fly against, and the edge of the world.

**The dark screen** (`BlackoutScreen.tsx`) follows the `blackout` stat: `dark`, and the
`words` on it. It shows when the player is knocked out (a boar, a fall, a crash, lightning) and when they sleep. The
fade itself is in the stylesheet.

**The cold.** `WarmthBar.tsx` is a thin strip over the health: how much warmth is left, and
what it feels like. It shows only under 70% or in wet clothes. `FrostEdge.tsx` is frost at
the edges of the screen, from 36% down. It is always mounted, on a layer of its own
(`will-change`): without that the end of its fade froze the game for 140 ms. Both read
stats that `src/game/sufferCold.ts` sends, and only when a whole degree or two in the
hundred change. The stats panel shows the air at the face, the floor's when it is
colder, and what it feels like.

**The winter's rows** in the stats panel (`formatWinter.ts`): how deep the snow lies and
what each real second adds or takes, what the player weighs and how far they sink here,
and the ice on the rivers and at the beach. A row is there only while it says something.

**What a villager says** goes through `spokenWords.ts`: `say(who, words)` shows it above the
prompt for as long as it takes to read, and `runSpeech` counts it down with the game's steps.
`Speech.tsx` draws it.

**Large messages** go through `notices.ts`: `showNotice(words, seconds)`. `runNotices` counts
in the step, so a message waits while the game is paused. Do not call `publishNotice`
from anywhere else, or two messages take each other off the screen.

**Online** (`OnlineSettings.tsx`): playing with a friend. `StartOnline` has your name and the
two ways to begin, `CodeToGive` and `CodeToPaste` are the two codes, `EndOnline` gives up or
ends the visit. It reads the `online` stat and sends the four `online-…` commands. Copying needs
a secure page (https or localhost); elsewhere the button selects the code and says Ctrl+C.
`FriendOnMap` draws the friend on the big map. The rest is in `src/online/README.md`.

## Who reaches what

The player, whenever the game is paused (the mouse is free). Commands such as
setting the time or the weather, or playing a save slot, go through the
bridge to the running game.

## Start reading

`mountOverlay.tsx`, `Overlay.tsx`, then `bridge.ts` and `bridgeMessages.ts`.
For the loading screen, `index.html`, `loading.css`, then
`followLoadingScreen.ts`.
