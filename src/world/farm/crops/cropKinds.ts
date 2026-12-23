import { HOURS_PER_DAY } from "../../calendar/calendar";

/** Every crop there is. The order is never saved: the names are. */
export const CROP_IDS = ["barley", "turnip", "rye"] as const;
export type CropId = (typeof CROP_IDS)[number];

export type CropKind = {
  readonly name: string;
  /** The item that is sown, one to a square. */
  readonly seed: string;
  /** The months it may be sown in, 0 for January, and what the player is told in the others. */
  readonly sowing: { readonly first: number; readonly last: number; readonly advice: string };
  /** Hours from seed to ripe with warmth and water all the time. Real weather takes longer. */
  readonly ripensIn: number;
  /** Degrees Celsius at which it only just grows, and from which it grows its best. */
  readonly warmth: readonly [none: number, best: number];
  /** Colder than this hurts it, once it is up. */
  readonly hardyTo: number;
  /** Grain has to be cut; a turnip is pulled by hand. */
  readonly needsSickle: boolean;
  /** What a healthy square gives. A poor one gives less, never less than one of each. */
  readonly gives: readonly { readonly item: string; readonly count: number }[];
};

/**
 * One crop for each season there is work in the fields: barley in spring,
 * turnips in summer, rye in autumn.
 *
 * Real barley takes four months, which is about forty hours of play. These
 * ripen in days instead: 10 to 12 for grain and 6 for turnips, and 20 for
 * barley sown on the first cold day of March. The season each is sown in and
 * the frost it stands are the real plant's.
 */
export const CROPS: Readonly<Record<CropId, CropKind>> = {
  barley: {
    name: "Barley",
    seed: "barley",
    sowing: { first: 2, last: 4, advice: "Barley is sown from March to May" },
    ripensIn: 10 * HOURS_PER_DAY,
    warmth: [-5, 5],
    hardyTo: -8,
    needsSickle: true,
    gives: [{ item: "barley", count: 4 }],
  },
  turnip: {
    name: "Turnips",
    seed: "turnip-seed",
    sowing: { first: 5, last: 7, advice: "Turnips are sown from June to August" },
    ripensIn: 5.5 * HOURS_PER_DAY,
    warmth: [2, 14],
    hardyTo: -6,
    needsSickle: false,
    gives: [
      { item: "turnip", count: 2 },
      { item: "turnip-seed", count: 2 },
    ],
  },
  rye: {
    name: "Rye",
    seed: "rye",
    sowing: { first: 8, last: 10, advice: "Rye is sown from September to November" },
    ripensIn: 10 * HOURS_PER_DAY,
    warmth: [-5, 5],
    hardyTo: -22,
    needsSickle: true,
    gives: [{ item: "rye", count: 4 }],
  },
};

/** The crop an item is the seed of, or null. */
export function cropOfSeed(item: string | undefined): CropId | null {
  return CROP_IDS.find((id) => CROPS[id].seed === item) ?? null;
}

export const isSowingMonth = ({ sowing }: CropKind, month: number): boolean =>
  month >= sowing.first && month <= sowing.last;
