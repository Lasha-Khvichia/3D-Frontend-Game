/** Which hand a thing belongs in when you take it out. */
export type Hand = "main" | "off";

export type ItemKind = {
  readonly id: string;
  /** What the player is told it is. */
  readonly name: string;
  /** How many fit in one slot. A tool is one; seeds and what grows from them stack. */
  readonly maxStack: number;
  /** Kilograms of one of it: what the player carries presses them into the snow. */
  readonly kilos: number;
  /** Health it gives back when eaten. Absent for what nobody would eat. */
  readonly food?: number;
  /** The hand it is drawn in. A hoe is swung, a lantern is carried. */
  readonly hand: Hand;
  /** Two or three letters for its slot until there are pictures. */
  readonly mark: string;
  /** The slot's tint on parchment, so a full bar can be read at a glance. */
  readonly tint: string;
};

/** Squares one bucket waters. */
export const BUCKET_HOLDS = 12;

/** Everything that can be carried. One entry per kind, never per thing held. */
export const ITEM_KINDS: Record<string, ItemKind> = {
  hoe: {
    id: "hoe",
    name: "Hoe",
    maxStack: 1,
    kilos: 1.8,
    hand: "main",
    mark: "HOE",
    tint: "#5a3a20",
  },
  sword: {
    id: "sword",
    name: "Sword",
    maxStack: 1,
    kilos: 1.4,
    hand: "main",
    mark: "SWD",
    tint: "#3d4650",
  },
  shovel: {
    id: "shovel",
    name: "Snow shovel",
    maxStack: 1,
    kilos: 1.6,
    hand: "main",
    mark: "SHV",
    tint: "#4a5a66",
  },
  broom: {
    id: "broom",
    name: "Broom, to fly on",
    maxStack: 1,
    kilos: 1,
    hand: "main",
    mark: "BRM",
    tint: "#5b3f66",
  },
  lantern: {
    id: "lantern",
    name: "Lantern",
    maxStack: 1,
    kilos: 1.1,
    hand: "off",
    mark: "LMP",
    tint: "#94681f",
  },
  sickle: {
    id: "sickle",
    name: "Sickle",
    maxStack: 1,
    kilos: 0.5,
    hand: "main",
    mark: "SKL",
    tint: "#5c5f3a",
  },
  bucket: {
    id: "bucket",
    name: "Empty bucket",
    maxStack: 1,
    kilos: 1.4,
    hand: "main",
    mark: "BKT",
    tint: "#6b4a2a",
  },
  // The count is the squares there is water left for: each weighs its share of the water and the bucket.
  "water-bucket": {
    id: "water-bucket",
    name: "Bucket of water",
    maxStack: BUCKET_HOLDS,
    kilos: 0.95,
    hand: "main",
    mark: "WTR",
    tint: "#2f5f7a",
  },
  barley: {
    id: "barley",
    name: "Barley, to sow or to eat",
    maxStack: 99,
    kilos: 0.05,
    food: 6,
    hand: "main",
    mark: "BLY",
    tint: "#a37a24",
  },
  rye: {
    id: "rye",
    name: "Rye, to sow or to eat",
    maxStack: 99,
    kilos: 0.05,
    food: 6,
    hand: "main",
    mark: "RYE",
    tint: "#7d6a3c",
  },
  turnip: {
    id: "turnip",
    name: "Turnip",
    maxStack: 99,
    kilos: 0.2,
    food: 25,
    hand: "main",
    mark: "TNP",
    tint: "#7c3558",
  },
  "turnip-seed": {
    id: "turnip-seed",
    name: "Turnip seed",
    maxStack: 99,
    kilos: 0.003,
    hand: "main",
    mark: "TSD",
    tint: "#4d6b3a",
  },
};

export function itemKind(id: string): ItemKind | null {
  return ITEM_KINDS[id] ?? null;
}
