import { smoothStep } from "../blend";
import { isTilled } from "../farm/tilledField";
import { nearRoad } from "../roads/offTheRoad";
import type { Ground } from "../terrain/Ground";
import type { LandPlan } from "../terrain/shapeGround";
import { treePlacements } from "../trees/treeLayout";

/** Metres of beach and shore wind before the first tree. */
const INLAND = 45;
/** Metres over the water a trunk stands: off the sand, and off a river's bank. */
const OVER_WATER = 1.5;
/** Trees thin out from here up, and stop at the tree line, a little under the end of the grass. */
const THINS = [54, 70] as const;
/** Rise per metre on which roots still hold: about 29 degrees. */
const STEEP = 0.55;
/** Metres between a trunk and the edge of a road. */
const OFF_THE_ROAD = 2.6;
/** Metres between a trunk and one of the village's trees, and a loose stone's edge. */
const OLD_TREE_GAP = 4.5;
const STONE_GAP = 1.2;
/** Metres from the middle of a spring's hill kept clear, so that its rock arch is seen. */
const SPRING_HILL = 26;
/** The village's trees stand wholly within this of the world's middle. */
const OLD_WOOD = 130;
/** Stones are found by the square they lie in, this many metres wide. */
const STONE_SQUARE = 16;

/** Something round that was there before the trees. */
export type Standing = { readonly x: number; readonly z: number; readonly reach: number };

const slope = { x: 0, z: 0 };

/**
 * Says whether a tree can stand at a place: what the ground, the water, the
 * roads, the stones, the springs and the village's trees have to say about it.
 * `chance` is the tree's own number from 0 to 1, for thinning up a mountain.
 */
export class RoomForTree {
  private readonly stones = new Map<string, Standing[]>();

  constructor(
    private readonly ground: Ground,
    private readonly plan: LandPlan,
    stones: readonly Standing[],
  ) {
    for (const stone of stones) {
      const reach = stone.reach + STONE_GAP;
      this.eachSquare(stone.x, stone.z, reach, (key) => {
        const here = this.stones.get(key);
        if (here) here.push(stone);
        else this.stones.set(key, [stone]);
      });
    }
  }

  at(x: number, z: number, chance: number): boolean {
    const { ground } = this;
    const height = ground.heightAt(x, z);
    if (chance < smoothStep(THINS[0], THINS[1], height)) return false;
    if (height - ground.waterSurfaceAt(x, z) < OVER_WATER) return false;
    ground.slopeAt(x, z, slope);
    if (Math.hypot(slope.x, slope.z) > STEEP) return false;
    if (ground.inlandAt(x, z) < INLAND) return false;
    return !nearRoad(x, z, OFF_THE_ROAD) && !this.taken(x, z);
  }

  private taken(x: number, z: number): boolean {
    if (this.nearTilled(x, z)) return true;
    const stones = this.stones.get(squareKey(x, z));
    if (stones?.some((it) => Math.hypot(it.x - x, it.z - z) < it.reach + STONE_GAP)) return true;
    const { hills } = this.plan;
    if (hills.some((it) => Math.hypot(it.centreX - x, it.centreZ - z) < SPRING_HILL)) return true;
    if (Math.max(Math.abs(x), Math.abs(z)) > OLD_WOOD) return false;
    return treePlacements().some((tree) => Math.hypot(tree.x - x, tree.z - z) < OLD_TREE_GAP);
  }

  /** A field from before the forests grew keeps its ground. */
  private nearTilled(x: number, z: number): boolean {
    for (let dz = -1.5; dz <= 1.5; dz += 1.5)
      for (let dx = -1.5; dx <= 1.5; dx += 1.5) if (isTilled(x + dx, z + dz)) return true;
    return false;
  }

  private eachSquare(x: number, z: number, reach: number, use: (key: string) => void): void {
    const [fromX, toX] = [
      Math.floor((x - reach) / STONE_SQUARE),
      Math.floor((x + reach) / STONE_SQUARE),
    ];
    const [fromZ, toZ] = [
      Math.floor((z - reach) / STONE_SQUARE),
      Math.floor((z + reach) / STONE_SQUARE),
    ];
    for (let row = fromZ; row <= toZ; row += 1)
      for (let column = fromX; column <= toX; column += 1) use(`${column},${row}`);
  }
}

function squareKey(x: number, z: number): string {
  return `${Math.floor(x / STONE_SQUARE)},${Math.floor(z / STONE_SQUARE)}`;
}
