# src/items

What the player carries: a bar of eight, a bag behind it, the off hand and the
belt.

## Main flows

1. `Inventory` is one flat array of slots. The bar, the bag, the hand and the
   belt are ranges of it (`slots.ts`), so one rule moves anything anywhere.
2. `Carrying` owns the slots and what is drawn in the hands. Each step it takes
   the player's item keys, moves the hands on, and says when the sword swings and
   when it bites. It
   tells React only when something moved.
3. `startingKit.ts` lists what a new game starts with: hoe, sword, snow shovel,
   lantern. `topUpKit.ts` gives an older save anything added since.

**A new item** is an entry in `itemKinds.ts`, a mesh and its place in
`src/player/hands/`, and what using it does (`src/game/`): the hoe is in
`workTheGround`, the sword in `fight`, the shovel in `shovelSnow`.

## Who reaches what

The player: number keys, the wheel, `L`, `Tab`, and dragging in the bag. The
bar and the bag send commands over `src/ui/bridge.ts`. The save reads and
restores the slots (`src/save/sections/carryingSection.ts`).

## Start reading

`Inventory.ts`, `Carrying.ts`, `itemKinds.ts`.
