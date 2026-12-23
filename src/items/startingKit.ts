import { BUCKET_HOLDS } from "./itemKinds";
import { BELT, HOTBAR_SLOTS } from "./slots";
import type { Kit } from "./topUpKit";

/** Seed for a first field of each crop. */
const SEED = 12;

/**
 * What the player begins with, and where it starts out.
 *
 * There is nowhere to buy or make anything yet, so the tools and a first
 * handful of each seed are simply there. The lantern starts on the belt rather
 * than in the bag: it lights the way from the first night without anybody
 * having to find it. The bucket starts full, so the first dry week is met
 * before the way to the water is known. The broom is first in the bag: its key
 * takes it out wherever it is carried.
 */
export const STARTING_KIT: Kit = [
  { id: "hoe", slot: 0 },
  { id: "sword", slot: 1 },
  { id: "shovel", slot: 2 },
  { id: "lantern", slot: BELT },
  { id: "sickle", slot: 3 },
  { id: "water-bucket", slot: 4, count: BUCKET_HOLDS },
  { id: "barley", slot: 5, count: SEED },
  { id: "turnip-seed", slot: 6, count: SEED },
  { id: "rye", slot: 7, count: SEED },
  { id: "broom", slot: HOTBAR_SLOTS },
];
