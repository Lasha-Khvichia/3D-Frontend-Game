# src/world/openings

The doors and the shutters of every house: opening, shutting, barring and bolting them.

## Main flows

**A door** (`Door.ts`). Pushed with `E` or by walking into it, it swings away from whoever
pushed. `F` from inside drops its bar (`DoorBar.ts`), which holds it from both sides.

**Shutters** (`ShutteredWindow.ts`). `E` opens and shuts them, and `F` bolts them
(`WindowLatch.ts`). Bolting shuts them on its way.

**All of them** (`VillageOpenings.ts`) are moved each step, and it says what there is to do for a
player who stands near one. Whatever happens is told to one listener, for the sounds.

**In a game with a friend** (`src/online/`). `left` lists how every door, and then every window,
is being left (`OpeningState.ts`). `leaveAs` leaves one as the friend left it, and it is heard.
The place in that list is its number in both games: never sort it or leave one out.

## Who can reach what

The player works any door or shutter within reach. A villager works his own door only. A barred
door opens for nobody. A friend can work every one of them, as in their own game.

## Start reading

`VillageOpenings.ts`, then `Door.ts`.
