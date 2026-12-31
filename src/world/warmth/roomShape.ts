import { WALL_THICKNESS, type HouseBlueprint, type Side } from "../houses/houseBlueprint";

/** Watts through a square metre of stone wall, and of thatch, for each degree between its sides. */
const THROUGH_WALLS = 1.5;
const THROUGH_ROOF = 1.1;

/** One room, as the air in it knows it. A house is one room, open to its rafters. */
export type RoomShape = {
  /** Square metres of floor. */
  readonly floor: number;
  /** Metres of air over the floor, with the space under the rafters spread flat. */
  readonly height: number;
  /** Metres round the walls, inside. */
  readonly round: number;
  /** Watts lost through walls and roof for each degree it is warmer than outside. */
  readonly loses: number;
};

/** Which way it is into the room from the wall the fire stands at, and how far to the wall across. */
export type RoomAcross = { readonly x: number; readonly z: number; readonly far: number };

const INTO: Record<Side, { readonly x: number; readonly z: number }> = {
  north: { x: 0, z: -1 },
  south: { x: 0, z: 1 },
  east: { x: -1, z: 0 },
  west: { x: 1, z: 0 },
};

export function roomAcrossOf({ width, depth, chimneyWall }: HouseBlueprint): RoomAcross {
  const into = INTO[chimneyWall];
  return { ...into, far: (into.x === 0 ? depth : width) - 2 * WALL_THICKNESS };
}

export function roomShapeOf({ width, depth, wallHeight, roofRise }: HouseBlueprint): RoomShape {
  const [across, along] = [width - 2 * WALL_THICKNESS, depth - 2 * WALL_THICKNESS];
  const floor = across * along;
  const round = 2 * (across + along);
  const height = wallHeight + roofRise / 2;
  return { floor, height, round, loses: THROUGH_WALLS * round * height + THROUGH_ROOF * floor };
}
