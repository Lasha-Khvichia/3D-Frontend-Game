import { smoothStep } from "../blend";
import { landInside } from "./islandShape";
import { coastProfile } from "./coastProfile";
import { hillsAt, mountainsAt, paintedRelief, reliefAllowedAt } from "./landRelief";
import { paintedAt, type PaintedLand } from "./paintedLand";

/**
 * How far inland the hills take to reach full height. Without the ramp they
 * would start at the waterline and every beach would end in a bank.
 */
const INLAND_RAMP = 140;

/**
 * The height of the ground anywhere in the world. One function for all of it:
 * sea floor, beach, hills, mountains, and the flat ground under every
 * settlement. A bigger world's painted land, if there is one, is joined to
 * today's island and stands on the same rules: the same beaches, the same
 * hills over it, flattened round settlements the same way.
 *
 * Nothing reads this at run time. It is sampled into the height grid, a tile
 * at a time (`buildGroundTile`), and everything after that — the mesh, the
 * player's feet, the grass — reads the grid, so that what you see and what
 * you stand on are the same numbers.
 */
export function terrainHeightAt(x: number, z: number, painted: PaintedLand | null): number {
  const inside = landInside(x, z, painted);
  const ground = coastProfile(inside);
  if (inside <= 0) return ground;

  const relief = smoothStep(0, INLAND_RAMP, inside) * reliefAllowedAt(x, z);
  if (relief <= 0) return ground;
  const land = hillsAt(x, z) + mountainsAt(x, z);
  if (!painted) return ground + land * relief;
  const rise = paintedRelief(paintedAt(painted, painted.rise, x, z), x, z);
  return ground + (land + rise) * relief;
}
