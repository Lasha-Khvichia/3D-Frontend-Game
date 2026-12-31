import type { ModelQuality } from "../../settings/gameSettings";
import type { Tier } from "./forestModels";

/** Metres from the eye to which each level of detail is drawn, with models in full detail. */
const TIER_ENDS: Record<Tier, number> = { close: 24, mid: 60 };
/** What the Model detail setting multiplies them by. A tree's picture is coarse, so Low keeps more than other models do. */
const REACH: Record<ModelQuality, number> = { low: 0.6, medium: 0.8, high: 1 };
/** Bushes grow into view over these shares of the last distance: they have no picture to take over from. */
const BUSH_WHOLE = 0.5;
const BUSH_GONE = 0.72;
/** The far pictures come in over these shares of it, while the trees they stand for are still there. */
const PICTURE_FROM = 0.86;
const PICTURE_WHOLE = 0.97;

/** Metres within which trees cast shadows, where the shadow map is a box of 48 m round the player. */
export const SHADOW_RANGE = 32;

/** The distances at which the forests' trees change from one level of detail to the next. */
export type TreeReach = {
  readonly close: number;
  readonly mid: number;
  readonly bush: readonly [number, number];
  readonly picture: readonly [number, number];
};

export function treeReach(quality: ModelQuality): TreeReach {
  const reach = REACH[quality];
  const mid = TIER_ENDS.mid * reach;
  return {
    close: TIER_ENDS.close * reach,
    mid,
    bush: [mid * BUSH_WHOLE, mid * BUSH_GONE],
    picture: [mid * PICTURE_FROM, mid * PICTURE_WHOLE],
  };
}
