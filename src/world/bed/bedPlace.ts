import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { House } from "../houses/buildHouse";
import { WALL_THICKNESS } from "../houses/houseBlueprint";
import type { HouseName } from "../houses/houseShapes";

/** The player's own house: the small cottage on the south side of the street. */
export const HOME: HouseName = "cottageEast";

/** Metres. The outside of the bed `tools/blender/build_bed.py` builds, and the top of its blanket. */
const WIDE = 1.09;
const LONG = 2.04;
const BED_TOP = 0.6;
/** Metres left between the bed and the wall, so no post stands in the stonework. */
const OFF_WALL = 0.02;
/** How far from the bed's side you stand when you get up: clear of its block, on open floor. */
const BESIDE = 0.65;

export type BedPlace = {
  /** The middle of the bed, on the floor. The head is to the south, as the model is. */
  readonly middle: Vector3;
  /** The bed, and all the way back to both walls behind it. */
  readonly low: Vector3;
  readonly high: Vector3;
  /** The top of what stops the player: the walls' own height. */
  readonly blockTop: number;
  /** Where you stand when you get up. */
  readonly beside: Vector3;
};

/**
 * The corner the bed stands in: the south-west one, beside the hearth, away
 * from the door and under a window's sill.
 */
export function bedPlaceIn(house: House): BedPlace {
  const { width, depth } = house.blueprint;
  const west = house.centreX - width / 2 + WALL_THICKNESS;
  const south = house.centreZ - depth / 2 + WALL_THICKNESS;
  const [side, foot] = [west + OFF_WALL + WIDE, south + OFF_WALL + LONG];
  return {
    middle: new Vector3(side - WIDE / 2, 0, foot - LONG / 2),
    low: new Vector3(west, 0, south),
    high: new Vector3(side, BED_TOP, foot),
    blockTop: house.blueprint.wallHeight,
    beside: new Vector3(side + BESIDE, 0, foot - LONG / 4),
  };
}
