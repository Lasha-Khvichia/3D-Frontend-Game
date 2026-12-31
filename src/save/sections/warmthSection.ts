import { defineSection } from "../saveSection";
import { isFiniteNumber, isPlainObject } from "../shapeChecks";

type WarmthData = { readonly warmth: number; readonly wet: number };

/**
 * How warm the player is and how wet their clothes, each 0 to 1. The air in
 * the houses is not here: it is what each fire makes of the date's weather.
 */
export const warmthSection = defineSection<WarmthData>({
  key: "warmth",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is WarmthData =>
    isPlainObject(data) && isFiniteNumber(data.warmth) && isFiniteNumber(data.wet),
  collect: ({ bodyWarmth }) => ({ warmth: bodyWarmth.warmth, wet: bodyWarmth.wet }),
  restore: ({ bodyWarmth }, data) => bodyWarmth.restore(data.warmth, data.wet),
});
