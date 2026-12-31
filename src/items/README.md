# src/items

What the player carries: a bar of eight, a bag behind it, the off hand and the
belt.

## Main flows

1. `Inventory` is one flat array of slots. The bar, the bag, the hand and the
   belt are ranges of it (`slots.ts`), so one rule moves anything anywhere.
2. `Carrying` owns the slots and what is drawn in the hands. Each step it takes
   the player's item keys, moves the hands on, and says when the sword swings and
   when it bites. In flight the hands are on the broom, and nothing else is used.
   It tells React only when something moved.
3. `startingKit.ts` lists what a new game starts with: hoe, sword, snow shovel,
   lantern, sickle, a full bucket, 12 seeds of each crop, and the broom, first in
   the bag. `topUpKit.ts` gives an older save anything added since.
4. **Each thing is given once.** `given` remembers it, and the save keeps it, so
   seed that was sown or eaten does not come back on the next load.

**Things that stack.** Seeds, grain and turnips stack to 99. Moving one pile onto another
of the same kind joins them. A bucket of water is a stack of 12: one for each
square it can still water. The last one turns it into an empty bucket
(`Carrying.useUp`).

**A harvest goes in whole or not at all** (`Inventory.addAll`, through
`Carrying.stow`). With no room in the bag the crop stays in the ground.

**Food** is an item with `food` in `itemKinds.ts`: the health it gives back.
Barley and rye 6, a turnip 25. `src/game/eatHeld.ts` eats it on a left click.

**Everything weighs something**: `kilos` in `itemKinds.ts`, for one of a stack.
`carriedKilos` adds it all up, and the snow carries the player by it.

**A new item** is an entry in `itemKinds.ts`, its weight included, a mesh and its place in
`src/player/hands/`, and what using it does (`src/game/`): the hoe, seeds, water
and sickle are in `workTheField`, the sword in `fight`, the shovel in `shovelSnow`,
the broom in `rideBroom`.

## Who reaches what

The player: number keys, the wheel, `L`, `Tab`, a left click, and dragging in the bag. The
bar and the bag send commands over `src/ui/bridge.ts`. The save reads and
restores the slots (`src/save/sections/carryingSection.ts`).

## Start reading

`Inventory.ts`, `Carrying.ts`, `itemKinds.ts`.
