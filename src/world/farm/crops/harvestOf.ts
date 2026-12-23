import type { Crop } from "./CropField";
import { CROPS } from "./cropKinds";

/**
 * What a square gives when it is taken up. A crop that suffered gives less,
 * and never less than one of each thing. A dead one still gives one seed
 * back, because there is nowhere to buy more: no crop can be lost for good.
 */
export function harvestOf({ kind, now }: Crop): { id: string; count: number }[] {
  const { gives, seed } = CROPS[kind];
  if (now.health <= 0) return [{ id: seed, count: 1 }];
  return gives.map(({ item, count }) => ({
    id: item,
    count: Math.max(1, Math.round(count * now.health)),
  }));
}
