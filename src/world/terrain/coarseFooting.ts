import { COARSE_SPACING, coarseHeightAt, type CoarseGround } from "./coarseGround";
import type { Ground } from "./Ground";
import type { Terrain } from "./Terrain";

/**
 * The ground's answers read from the coarse 8 m ground, for placing things
 * over the whole of a bigger world at once.
 *
 * Asking the terrain itself would grow every tile asked about, on the page.
 * Heights and slopes come from the coarse ground instead; the water's surface
 * and how far inland a point lies come from the terrain, which reads neither
 * from a tile that is not grown (rivers run only through kept tiles). Good
 * for deciding where something goes, never for standing it on the ground:
 * between its samples it leaves out the fine grid's 4 m detail.
 */
export function coarseFooting(terrain: Terrain, coarse: CoarseGround): Ground {
  const extent = terrain.grid.extent;
  const heightAt = (x: number, z: number): number => coarseHeightAt(coarse, extent, x, z);
  return {
    heightAt,
    slopeAt(x, z, out) {
      out.x =
        (heightAt(x + COARSE_SPACING, z) - heightAt(x - COARSE_SPACING, z)) / (2 * COARSE_SPACING);
      out.z =
        (heightAt(x, z + COARSE_SPACING) - heightAt(x, z - COARSE_SPACING)) / (2 * COARSE_SPACING);
    },
    waterSurfaceAt: (x, z) => terrain.waterSurfaceAt(x, z),
    waterDepthAt: (x, z) => Math.max(0, terrain.waterSurfaceAt(x, z) - heightAt(x, z)),
    inlandAt: (x, z) => terrain.inlandAt(x, z),
  };
}
