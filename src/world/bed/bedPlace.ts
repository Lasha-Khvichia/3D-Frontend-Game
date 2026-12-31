import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { House } from "../houses/buildHouse";
import { WALL_THICKNESS } from "../houses/houseBlueprint";
import type { HouseName } from "../houses/houseShapes";

/** The player's own house: the small cottage on the south side of the street. */
export const HOME: HouseName = "cottageEast";

/** Metres. The outside of the bed `tools/blender/build_bed.py` builds, and the top of its blanket. */
const WIDE = 1.09;
const LONG = 2.04;
export const BED_TOP = 0.6;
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
 * The corner a bed stands in: a southern one, away from the door and under a
 * window's sill. The player's is the western, beside the hearth; where the
 * hearth is on the west wall itself, the bed goes to the east.
 */
export function bedPlaceIn(house: House): BedPlace {
  const { width, depth, chimneyWall, wallHeight } = house.blueprint;
  const east = chimneyWall === "west";
  const wall = house.centreX + (east ? 1 : -1) * (width / 2 - WALL_THICKNESS);
  const into = east ? -1 : 1;
  const south = house.centreZ - depth / 2 + WALL_THICKNESS;
  const [side, foot] = [wall + into * (OFF_WALL + WIDE), south + OFF_WALL + LONG];
  return {
    middle: new Vector3(side - (into * WIDE) / 2, 0, foot - LONG / 2),
    low: new Vector3(Math.min(wall, side), 0, south),
    high: new Vector3(Math.max(wall, side), BED_TOP, foot),
    blockTop: wallHeight,
    beside: new Vector3(side + into * BESIDE, 0, foot - LONG / 4),
  };
}
