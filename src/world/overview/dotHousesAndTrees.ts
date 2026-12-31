import { ALL_HOUSES } from "../houses/settlements";
import type { GridExtent } from "../terrain/gridExtent";
import { treePlacements } from "../trees/treeLayout";

type Rgb = readonly [number, number, number];
const ROOF: Rgb = [92, 60, 44];
const CROWN: Rgb = [44, 70, 34];
/** Metres across a tree's crown. */
const CROWN_WIDE = 7;

/** Puts every roof and every tree's crown on the picture of the land from above. */
export function dotHousesAndTrees(
  colours: Uint8Array,
  width: number,
  height: number,
  metresPerTexel: number,
  extent: GridExtent,
): void {
  const dot = (x: number, z: number, wide: number, long: number, colour: Rgb): void => {
    const from = (at: number, origin: number, size: number): number =>
      Math.round((at - origin - size / 2) / metresPerTexel);
    const texels = (size: number): number => Math.max(1, Math.round(size / metresPerTexel));
    const [left, low] = [from(x, extent.originX, wide), from(z, extent.originZ, long)];
    for (let row = Math.max(0, low); row < Math.min(height, low + texels(long)); row += 1) {
      for (
        let column = Math.max(0, left);
        column < Math.min(width, left + texels(wide));
        column += 1
      ) {
        colours.set(colour, (row * width + column) * 4);
      }
    }
  };
  for (const { blueprint, centreX, centreZ } of ALL_HOUSES) {
    dot(centreX, centreZ, blueprint.width, blueprint.depth, ROOF);
  }
  for (const { x, z } of treePlacements()) dot(x, z, CROWN_WIDE, CROWN_WIDE, CROWN);
}
