# src/world/people

The people who live in the world. One so far: Jost Harke, the woodcutter, in the
small cottage at the west end of the village street.

## What each file knows

| File or folder            | What it does                                                               |
| ------------------------- | -------------------------------------------------------------------------- |
| `woodcutter.ts`           | who he is, his house, and his things: body, bed, yard, bench               |
| `Villagers.ts`            | runs everybody each step, chooses their detail, finds who is looked at     |
| `Villager.ts`             | one person's life: gets them to what they should be doing                  |
| `Walker.ts`               | their feet: along a path, slower round corners, to a stand at its end      |
| `Bearing.ts`              | how they hold themselves: which movement, the change between two, the head |
| `sayings.ts`              | what the woodcutter says                                                   |
| `day/dayRules.ts`         | what to do at an hour, first rule that fits                                |
| `day/homePlaces.ts`       | where each thing in the day is done                                        |
| `day/hourNow.ts`          | the hour as a villager sees it: sun, rain, wind, cold, snow                |
| `paths/walkGrid.ts`       | where in the village can be walked: walls with their doorways left out     |
| `paths/findPath.ts`       | the way between two places, as a few corners                               |
| `body/joints.json`, `.ts` | the 53 joints of the skeleton everybody shares                             |
| `body/Figure.ts`          | the bones bent into a pose                                                 |
| `body/loadBody.ts`        | reads a body: every layer of clothes at three levels of detail             |
| `body/PersonBody.ts`      | the body as drawn: outfits, levels, bones                                  |
| `body/bodyMaterials.ts`   | the two materials: skin and clothes, and hair                              |
| `poses/`                  | the movements: `walk`, `rest` (stand, warm, sit, sleep), `chop`            |
| `yard/`                   | his block, axe, logs, woodpile and bench                                   |

## Main flows

**What he does now** (`taskAt`). It is worked out every step from the hour, the
sun, the weather and the snow, and nothing about it is saved. The first rule that
fits wins, and the weather comes before the work:

| When                                                              | Task       |
| ----------------------------------------------------------------- | ---------- |
| from his bedtime until half an hour before sunrise (4:45 to 7:15) | `sleep`    |
| the next 40 minutes                                               | `tendFire` |
| rain, thunder, deep snow, great cold or storm                     | `fireside` |
| 11 to 12, and 17 to 18                                            | `eat`      |
| 14 to 15:18                                                       | `visit`    |
| other daylight until 17                                           | `chop`     |
| 18 until dark, if it is warm and still                            | `bench`    |
| anything else                                                     | `fireside` |

His bedtime is his house's own (`houseEvening`), so he goes to bed when his windows go
dark. It takes more rain to drive him in than to keep him in: a passing shower does not
send him back and forth.

**One step** (`src/game/liveTheirDay.ts`, after the fires).

1. If the clock jumped, or he is more than 200 m off, he is simply where the hour
   says (`beThere`): no walk, his door shut, barred if he sleeps, his fire lit.
2. Otherwise a new task sets him on his way (`setOut`): he finishes the log he is
   on, gets up, and walks a path over the village's grid.
3. At his own door he pushes it open, waits until it is wide, goes through and pulls it
   to behind him. Barred from inside, he lifts the bar first. Barred against him, he waits.
4. For the night he bars the door before he lies down.
5. He stops for a player who stands in his way, and walks on when they step aside.
6. At his fire, he lights it again if somebody has put it out.
7. His pose is worked out, the one before faded into it, his head turned to a player
   within 5 m, and his bones set. Far off this is done every third step only.

**Between steps** (`present`) he is drawn part of the way from his last place to his
newest, like the player's eyes.

**Speaking** (`src/game/talkToVillager.ts`). `E` within 2.6 m, looking at him.
He greets you, then says something about what he is at, then what tomorrow brings, which
is right because `forecastFor` reads the same sky. He turns to you unless he is
sitting or working. The words are drawn by `src/ui/Speech.tsx`.

**Splitting a log** (`poses/chop.ts`). Rows of keys say where the axe is at each
moment, and both hands are put on its handle. The log is not a row of keys: it goes
where his left palm is until it stands on the block, so it can never float. At
`BLOW` two halves fly apart (`LogHalves`) and the sound is told.

**Walking** (`poses/walk.ts`). The angles are those measured on people. `STRIDE` is
worked out from the pose itself, so his shoes do not slide.

**A friend's body** (`src/online/FriendBody.ts`) is a `PersonBody` too, with a wardrobe of its own
(`Wardrobe`) and one more movement, `ride` (`poses/ride.ts`): astride the broom. It is made when
the friend joins and disposed when they leave; no villager ever is. `levelAt` says for both how
finely a body is drawn.

## Clothes, and never naked

Every garment is a layer of its own in the model (`Layer`). `OUTFITS` lists what is worn
when. The linen shirt and drawers are under everything: any outfit without breeches or
doublet must have `linen`. Outfits are sewn together once, when the model arrives, so that
he costs two draw calls and changing clothes costs nothing. He changes only while the player is
not in his house; if they are, he sleeps in his clothes.

## Who can reach what

- The player can talk to him, stand in his way, put out his fire and open his door.
  His bar keeps them out at night, unless they are inside already.
- A sword does nothing to him, and boars do not see him.
- He cannot be climbed or pushed: his block (`createBlock`) is 2.5 m high and goes with him.
- He opens only his own door.

## Rules that fail silently

- **A pose turns joints that were never turned at rest.** Every joint has the body's own
  directions in the first stance, so the model must be exported with `joints.json`
  from the same run. An old file beside a new one tears him apart.
- **The door's own line does not say who is outside.** His yard lies beside the house, on
  the inner side of that line. Ask whether a point is within the walls.
- **A house's `footprint` is larger than its walls**, for the grass. Paths use `outsideOf`.
- **Anything new that stands in the village must go into the grid** (`buildPeople`), or he walks
  through it.
- **His shaders are built while loading** (`drawForLoading`): every outfit at every level.
  A new material on him needs to be drawn there too, or it freezes the first meeting.
- He takes light "thrown back" from the ground (`throwLightBack`), because the scene has none,
  and a face under a hat was black at noon.

## Start reading

`dayRules.ts`, then `Villager.ts`, then `Bearing.ts`. For the movements, `Figure.ts` and
`poses/rest.ts`. The model is made by `tools/blender/villager/`.
