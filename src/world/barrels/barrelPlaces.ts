import type { House } from "../houses/buildHouse";
import type { Side } from "../houses/houseBlueprint";
import { between, createSeededRandom, seedFromText } from "../houses/seededRandom";
import type { ModelPlace } from "../models/ModelInstances";
import { BARREL_RADIUS } from "./barrelShape";

/**
 * A barrel, and the wall behind it: which way is out of the wall, and how far
 * the wall's face is from the barrel's middle.
 */
export type BarrelPlace = ModelPlace & {
  readonly outX: number;
  readonly outZ: number;
  readonly toWall: number;
};

const OUTWARD: Record<Side, readonly [x: number, z: number]> = {
  north: [0, 1],
  south: [0, -1],
  east: [1, 0],
  west: [-1, 0],
};

/** What stands together, as sizes: one barrel, a pair, or a barrel with a keg by it. */
const GROUPS: readonly (readonly number[])[] = [[1], [1], [1, 0.97], [1, 0.7], [0.98, 0.72, 0.7]];
/** Share of houses with a second group, on a wall other than the door's and the chimney's. */
const SECOND_GROUP = 0.35;
/** Metres clear of the wall: past the stones that stand proud of it. */
const OFF_WALL = [0.1, 0.16] as const;
/** Metres of wall left bare at the corner, and between one barrel and the next. */
const OFF_CORNER = 0.14;
const APART = [0.03, 0.09] as const;
/** Metres of wall left bare beside a doorway, so nothing narrows the way in. */
const OFF_DOOR = 0.35;
/** And beside an open shutter, so no barrel gives a step up onto its edge. */
const OFF_SHUTTER = 0.15;

/**
 * The barrels by every house, the same ones in every game: the house's name
 * is the seed.
 *
 * They stand at the corners, which no chimney reaches. Nothing stands in
 * front of a door or under a window: an open shutter's lower edge, a step up
 * from a barrel's top, held a player who jumped there in mid-air. A group that
 * would reach an opening loses its last barrels.
 */
export function barrelPlaces(house: House): BarrelPlace[] {
  const { doorWall, chimneyWall, name } = house.blueprint;
  const random = createSeededRandom(seedFromText(`${name}-barrels`));
  const others = (Object.keys(OUTWARD) as Side[]).filter(
    (side) => side !== doorWall && side !== chimneyWall,
  );
  if (random() < 0.5) others.reverse();
  // The door's wall first, where the street sees them; the others where it has no room.
  const groups = [doorWall, ...others]
    .map((side) => groupAgainst(house, side, random))
    .filter((group) => group.length > 0);
  return groups.slice(0, random() < SECOND_GROUP ? 2 : 1).flat();
}

/** One group along one wall, from whichever of its two corners has room for it. */
function groupAgainst(house: House, side: Side, random: () => number): BarrelPlace[] {
  const sizes = GROUPS[Math.floor(random() * GROUPS.length)]!;
  const first = random() < 0.5 ? -1 : 1;
  // Drawn before either corner is tried, so both corners get the same barrels.
  const barrels = sizes.map((scale) => ({
    scale,
    turn: random() * Math.PI * 2,
    apart: between(random, ...APART),
    offWall: between(random, ...OFF_WALL),
  }));
  for (const end of [first, -first]) {
    const placed = lineUp(house, side, end, barrels);
    if (placed.length > 0) return placed;
  }
  return [];
}

type Barrel = { scale: number; turn: number; apart: number; offWall: number };

/** Barrels side by side out from one corner, stopping short of the first opening. */
function lineUp(house: House, side: Side, end: number, barrels: readonly Barrel[]): BarrelPlace[] {
  const { width, depth } = house.blueprint;
  const [outX, outZ] = OUTWARD[side];
  const facesX = outX !== 0;
  const toWall = (facesX ? width : depth) / 2;
  const toCorner = (facesX ? depth : width) / 2;
  const room = Math.min(toCorner * 2, ...openingsFrom(house, side, end, toCorner));
  const places: BarrelPlace[] = [];
  let taken = OFF_CORNER;
  for (const { scale, turn, apart, offWall } of barrels) {
    const radius = BARREL_RADIUS * scale;
    if (taken + radius * 2 > room) break;
    const along = end * (toCorner - taken - radius);
    const out = toWall + radius + offWall;
    places.push({
      x: house.centreX + outX * out + (facesX ? 0 : along),
      y: 0,
      z: house.centreZ + outZ * out + (facesX ? along : 0),
      turn,
      scale,
      outX,
      outZ,
      toWall: radius + offWall,
    });
    taken += radius * 2 + apart;
  }
  return places;
}

/** How far each opening in a wall leaves free, measured from one of its corners. */
function openingsFrom(house: House, side: Side, end: number, toCorner: number): number[] {
  const [outX, outZ] = OUTWARD[side];
  return house.openings
    .filter((opening) => opening.outward.x === outX && opening.outward.z === outZ)
    .map((opening) => {
      const middle =
        outX !== 0 ? opening.centre.z - house.centreZ : opening.centre.x - house.centreX;
      // A window's open shutters each reach half its width past the hole.
      const reach =
        opening.kind === "door" ? opening.width / 2 + OFF_DOOR : opening.width + OFF_SHUTTER;
      return toCorner - end * middle - reach;
    });
}
