import { afterLoading } from "../map/afterLoading";
import { paintInSlices } from "../map/paintInSlices";
import type { HeightGrid } from "../terrain/HeightGrid";
import type { LandBelow } from "./LandBelow";
import { paintLandPicture } from "./paintLandPicture";

/**
 * Paints the land from above once the game is open, in the browser's idle
 * moments, and hurries once the player is up there and waiting for it.
 */
export async function serveLandBelow(grid: HeightGrid, landBelow: LandBelow): Promise<void> {
  await afterLoading();
  const coarse = await grid.coarse;
  const painting = paintLandPicture(grid, coarse);
  landBelow.show(
    await paintInSlices(painting, () => (landBelow.isWanted ? "now" : "whenever")),
    grid.extent,
  );
}
