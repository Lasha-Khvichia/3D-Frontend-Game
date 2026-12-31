import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Ground } from "../world/terrain/Ground";
import { PLAYER_HEIGHT } from "./createPlayerBean";
import type { Ledge } from "./findLedge";

/** Metres ahead of the body's middle that its hands feel for the edge, and that it lands past it. */
const FEELS = 0.5;
const LANDS = 1.2;
/** Ground this far over the feet within an arm's length is no bed rising: it is the edge of ice. */
const NO_BED_RISES = 1.15;
/** The far place is level with the edge within this, or the climb ends on the edge itself. */
const LEVEL = 0.2;

/**
 * The edge of the ice straight ahead of a swimmer, or null in open water. Ice
 * is ground at the water's own surface, so to a swimmer it begins as a wall:
 * without this the footing would lift them through it in a single step.
 */
export function iceEdgeAhead(
  ground: Ground,
  at: Vector3,
  towardX: number,
  towardZ: number,
): Ledge | null {
  const topY = ground.heightAt(at.x + towardX * FEELS, at.z + towardZ * FEELS);
  if (topY - (at.y - PLAYER_HEIGHT / 2) < NO_BED_RISES) return null;
  const far = ground.heightAt(at.x + towardX * LANDS, at.z + towardZ * LANDS);
  const reach = Math.abs(far - topY) < LEVEL ? LANDS : FEELS;
  const floorY = reach === LANDS ? far : topY;
  const landing = new Vector3(
    at.x + towardX * reach,
    floorY + PLAYER_HEIGHT / 2,
    at.z + towardZ * reach,
  );
  return { landing, topY, isPlatform: true };
}
