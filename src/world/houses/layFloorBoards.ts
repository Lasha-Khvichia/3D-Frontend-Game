import type { House } from "./buildHouse";
import { WALL_THICKNESS } from "./houseBlueprint";
import { between, createSeededRandom, seedFromText } from "./seededRandom";

/** Metres the top of the boards stands over the ground. Under the hearth's slab, and too little to feel. */
export const FLOOR_TOP = 0.02;
/** What `tools/blender/build_floor_texture.py` paints: boards one above the other, then a strip of gap. */
export const STRIPS = 8;
export const GAP_STRIP = STRIPS - 1;
export const STRIP_LONG = 2.56;
const BOARD_WIDE = 0.19;

/** Metres a board runs before the next one is butted against it, and the gap left there. */
const SHORTEST = 1.3;
const LONGEST = 2.5;
const JOINT = 0.004;

/** One board as seen from above, and which piece of the picture it is cut from. */
export type FloorBoard = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly alongX: boolean;
  readonly strip: number;
  /** Metres along the strip where it is cut. */
  readonly cutAt: number;
};

/** The room between the walls, and the way through the wall under each door. */
export type FloorArea = Pick<FloorBoard, "minX" | "maxX" | "minZ" | "maxZ" | "alongX">;

/** Boards run the long way of a room, and across the way in a doorway. */
export function floorAreas({ blueprint, centreX, centreZ, openings }: House): FloorArea[] {
  const halfX = blueprint.width / 2 - WALL_THICKNESS;
  const halfZ = blueprint.depth / 2 - WALL_THICKNESS;
  const doors = openings.filter(({ kind }) => kind === "door");
  return [
    areaOf(centreX, centreZ, halfX, halfZ, halfX >= halfZ),
    ...doors.map(({ centre, along, width, wallThickness }) => {
      const alongX = along.x !== 0;
      const [wide, thick] = [width / 2, wallThickness / 2];
      return areaOf(centre.x, centre.z, alongX ? wide : thick, alongX ? thick : wide, alongX);
    }),
  ];
}

const areaOf = (
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  alongX: boolean,
): FloorArea => ({
  ...{ minX: x - halfX, maxX: x + halfX },
  ...{ minZ: z - halfZ, maxZ: z + halfZ, alongX },
});

/** The same house gets the same boards at every load: they are drawn from its name. */
export function layFloorBoards(house: House): FloorBoard[] {
  const random = createSeededRandom(seedFromText(`${house.blueprint.name}-floor`));
  return floorAreas(house).flatMap((area) => boardsOver(area, random));
}

function boardsOver(area: FloorArea, random: () => number): FloorBoard[] {
  const { alongX } = area;
  const [from, to] = alongX ? [area.minX, area.maxX] : [area.minZ, area.maxZ];
  const [low, high] = alongX ? [area.minZ, area.maxZ] : [area.minX, area.maxX];
  // A whole number of boards, each a hair wider or narrower than its picture.
  const rows = Math.max(1, Math.round((high - low) / BOARD_WIDE));
  const wide = (high - low) / rows;
  const boards: FloorBoard[] = [];
  let strip = 0;
  for (let row = 0; row < rows; row += 1) {
    const [near, far] = [low + row * wide, low + (row + 1) * wide];
    // The first board of a row is a cut one, so no two rows end side by side.
    let end = from + between(random, 0.4, LONGEST);
    for (let start = from; start < to; end = start + between(random, SHORTEST, LONGEST)) {
      const last = to - end < SHORTEST / 2;
      const stop = last ? to : end;
      // Any strip but the one before, or two boards side by side look alike.
      strip = (strip + 1 + Math.floor(random() * (GAP_STRIP - 1))) % GAP_STRIP;
      const look = { alongX, strip, cutAt: random() * STRIP_LONG };
      const until = last ? stop : stop - JOINT;
      boards.push(
        alongX
          ? { minX: start, maxX: until, minZ: near, maxZ: far, ...look }
          : { minX: near, maxX: far, minZ: start, maxZ: until, ...look },
      );
      start = stop;
    }
  }
  return boards;
}
