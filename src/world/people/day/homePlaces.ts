import type { BedPlace } from "../../bed/bedPlace";
import { BED_TOP } from "../../bed/bedPlace";
import type { Hearth } from "../../fire/Hearth";
import type { Footprint } from "../../footprint";
import type { House } from "../../houses/buildHouse";
import type { Door } from "../../openings/Door";
import type { Step } from "../paths/findPath";
import { outsideOf } from "../paths/walkGrid";
import type { Spot } from "../yard/Woodyard";
import { BENCH_HIGH } from "../yard/yardSizes";
import type { Task } from "./dayRules";

/** What he does with himself once he is there. */
export type Doing = "warm" | "chop" | "stand" | "sit" | "sleep";

/** Somewhere to be busy: where he walks to, and where he then sits, lies or stands. */
export type Goal = {
  /** Where the walk ends: beside the bed, before the bench. The same as `spot` where he stays on his feet. */
  readonly from: Step;
  readonly spot: Spot;
  readonly doing: Doing;
  /** The top of what he sits or lies on, over the floor there. */
  readonly top: number;
};

/** Metres from the fire he stands, from his doorway he works the bar, and from the bench he sits down. */
const BY_THE_FIRE = 1.2;
const AT_THE_DOOR = 0.72;
const BEFORE_THE_BENCH = 0.5;

/** Everything in a day, as places. */
export type HomePlaces = {
  readonly house: House;
  /** The ground its walls stand round. */
  readonly walls: Footprint;
  readonly door: Door;
  readonly hearth: Hearth;
  /** Just inside the door, where the bar is in reach. */
  readonly atTheDoor: Step;
  readonly goals: Readonly<Record<Task, Goal>>;
};

/** Works out where one person's day takes place, from his house, his bed, his yard and whom he visits. */
export function homePlaces(
  house: House,
  door: Door,
  hearth: Hearth,
  bed: BedPlace,
  work: Spot,
  bench: Spot,
  visit: Spot,
): HomePlaces {
  const { firePoint } = hearth;
  const [toRoomX, toRoomZ] = [house.centreX - firePoint.x, house.centreZ - firePoint.z];
  const far = Math.hypot(toRoomX, toRoomZ);
  const fire: Spot = {
    x: firePoint.x + (toRoomX / far) * BY_THE_FIRE,
    z: firePoint.z + (toRoomZ / far) * BY_THE_FIRE,
    heading: Math.atan2(-toRoomX, -toRoomZ),
  };
  const { centre, outward } = door.opening;
  const upright = (spot: Spot, doing: Doing): Goal => ({ from: spot, spot, doing, top: 0 });
  const byTheFire = upright(fire, "warm");
  return {
    house,
    walls: outsideOf(house),
    door,
    hearth,
    atTheDoor: { x: centre.x - outward.x * AT_THE_DOOR, z: centre.z - outward.z * AT_THE_DOOR },
    goals: {
      tendFire: byTheFire,
      fireside: byTheFire,
      eat: byTheFire,
      chop: upright(work, "chop"),
      visit: upright(visit, "stand"),
      bench: {
        from: {
          x: bench.x + Math.sin(bench.heading) * BEFORE_THE_BENCH,
          z: bench.z + Math.cos(bench.heading) * BEFORE_THE_BENCH,
        },
        spot: bench,
        doing: "sit",
        top: BENCH_HIGH,
      },
      sleep: {
        from: { x: bed.beside.x, z: bed.beside.z },
        // On his back, his head to the south, where the pillow is.
        spot: { x: bed.middle.x, z: bed.middle.z - 0.06, heading: 0 },
        doing: "sleep",
        top: BED_TOP,
      },
    },
  };
}
