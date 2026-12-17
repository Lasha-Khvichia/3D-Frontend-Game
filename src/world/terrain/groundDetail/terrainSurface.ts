import { onShore, roadCover, rockShare } from "../terrainColour";

/** The vertex data that carries the four shares; `GroundDetailPlugin` reads it. */
export const SURFACE_KIND = "groundSurface";

/**
 * How much of each textured surface lies at one vertex: meadow, road, sand
 * and rock, in that order, which is the order of the layers in the texture
 * strips (`tools/blender/build_ground_textures.py`).
 *
 * The same three rules `terrainColour` paints by — the shore line, rock on
 * steep ground, the road worn over both — so a texture never disagrees with
 * the colour it lies on. The seabed counts as sand, as its colour does.
 */
export function terrainSurface(
  above: number,
  steepness: number,
  speckle: number,
  road: number,
  out: number[],
): void {
  const shore = onShore(above, speckle) ? 1 : 0;
  const rock = rockShare(steepness);
  const worn = road > 0 ? roadCover(road, speckle) : 0;
  const open = (1 - rock) * (1 - worn);
  out.push((1 - shore) * open, worn, shore * open, rock * (1 - worn));
}
