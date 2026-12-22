import { PAVED } from "./cobblePlaces";
import { roadShareAt } from "./roadField";
import { villageStreet, type Street } from "./villageStreet";

/** The share of road where the grass stands at full height again, 35 cm past the edge. */
const BARE = 0.75;

let street: Street | null = null;

/**
 * What a road is made of at this spot, for the feet on it: stone where the
 * village street is cobbled, dirt on every other road, null off them all.
 * It follows what is drawn there — the same street the cobbles are laid over,
 * and the same edge the grass keeps off.
 */
export function roadUnderfoot(x: number, z: number): "stone" | "dirt" | null {
  const share = roadShareAt(x, z);
  if (share < BARE) return null;
  street ??= villageStreet();
  const cobbled =
    share >= PAVED &&
    x >= street.westX &&
    x <= street.eastX &&
    Math.abs(z - street.centreZ) <= street.halfWidth;
  return cobbled ? "stone" : "dirt";
}
