import { SETTLEMENTS } from "../world/houses/settlements";

/** Within this of a settlement's middle, the player is near it. */
const NEAR = 300;

/**
 * Where a spot on the island is, in words, for the slot list: "In Millbrook",
 * "Near the village", or "In the wilds, nearest Greyfen".
 */
export function placeName(x: number, z: number): string {
  let nearest = SETTLEMENTS[0];
  let distance = Infinity;
  for (const settlement of SETTLEMENTS) {
    const away = Math.hypot(settlement.centreX - x, settlement.centreZ - z);
    if (away < distance) {
      distance = away;
      nearest = settlement;
    }
  }
  if (!nearest) return "";
  const name = nearest.name === "village" ? "the village" : capitalise(nearest.name);
  if (distance <= nearest.clearance) return `In ${name}`;
  if (distance <= NEAR) return `Near ${name}`;
  return `In the wilds, nearest ${name}`;
}

function capitalise(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}
