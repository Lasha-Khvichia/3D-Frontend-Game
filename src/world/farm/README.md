# src/world/farm

The fields: broken ground, what is sown in it, and how it grows.

## Main flows

**One step in the field** (`src/game/workTheField.ts`, 60 times a second).

1. `Farming.aim` finds the square of ground, one metre wide, the player looks
   at: at most 1.5 m away. It says whether it is broken and how much snow lies on it.
2. What is in the hand decides what `E` can do there:

| In the hand        | On                      | `E`                                         |
| ------------------ | ----------------------- | ------------------------------------------- |
| hoe                | unbroken ground         | breaks it, 2.9 m or more from a forest tree |
| seed, in its month | broken, empty ground    | sows it, one seed a square                  |
| bucket of water    | a growing crop, not wet | waters it; a full bucket waters 12 squares  |
| sickle             | ripe barley or rye      | reaps it                                    |
| anything           | ripe turnips            | pulls them                                  |
| anything           | a dead crop             | clears it away, and gives one seed back     |

3. `Farming.mark` marks the square, bright if the hand can work it. The line at
   the bottom of the screen says what `E` does, or why it does nothing.

Under more than 8 cm of snow nothing can be done until it is dug away.

**The three crops** (`crops/cropKinds.ts`).

| Crop    | Sown in               | Ripe after, in good weather | Dies in frost below | A healthy square gives |
| ------- | --------------------- | --------------------------- | ------------------- | ---------------------- |
| Barley  | March to May          | 10 to 12 days               | −8 °C               | 4 barley               |
| Turnips | June to August        | about 6 days                | −6 °C               | 2 turnips, 2 seeds     |
| Rye     | September to November | 10 to 12 days               | −22 °C              | 4 rye                  |

A game day is 20 real minutes. Barley sown on the first cold day of March takes
about 20 days.

**How a crop grows** (`crops/growCrop.ts`), an hour at a time.

1. It grows by how warm the hour is. Higher ground is colder.
2. Below 30% water it grows slower. With no water for five days it dies.
3. Three hours of the heaviest rain fill its water. A watering fills it at once,
   and lasts six days when it is 20 °C, longer when it is colder.
4. Frost colder than the crop can stand takes its health, once it is above the
   ground. Good hours give health back in six days.
5. A crop that suffered gives less (`crops/harvestOf.ts`), never less than one.

**Growth is worked out, not stored** (`crops/CropField.ts`). Only what the player
did is kept: which square, what, the hour it was sown and the hours it was
watered. The rest is replayed from the weather, which is a function of the
date. So a field you walked past every day, a night slept away, a date set in the
menu and a loaded save all give the same field. If the clock is put back
before the sowing, the crop counts as sown now.

**How the soil is drawn** (`TilledGround.ts`). One thin instance of one ridged
tile for each broken square within 140 m. With no broken ground one instance of
no size is drawn, so its shader is built while the game loads.

**How the crops are drawn** (`crops/CropPlants.ts`).

1. `cropLook.ts` turns a crop's growth and health into a model, a height and a
   colour.
2. `cropModels.ts` says how far each detail level of a model is drawn.
3. Each model and level is one `CropBatch`: one mesh, one draw call, however
   many squares wear it. It leans each square to the slope of its ground. A field that
   outgrows its buffer gets a new one through `setInstances` (`src/core/keptDrawing.ts`).
4. They are laid again when something changes, or when the player has moved 2.5 m.
5. `CropWindPlugin` bends them in the wind, in the shader.

The models come from `tools/blender/build_crops.py`.

**With a friend** (`src/online/SharedDeeds.ts`). `Farming.breakSquares` breaks the squares the
friend broke. `CropField.setDown` puts one square as it stands in their game, and grows it from
its sowing to now, as a loaded save is.

## Who reaches what

The player, with the right thing in hand (see the table). The save reads and
restores broken squares and sown crops (`src/save/sections/farmSection.ts`). The
Model detail setting shortens the distances the detail levels are drawn to.
Nothing else changes a field: boars walk through it.

## Start reading

`src/game/workTheField.ts`, `Farming.ts`, `crops/cropKinds.ts`,
`crops/growCrop.ts`, `crops/CropField.ts`. For the drawing: `crops/CropPlants.ts`.
