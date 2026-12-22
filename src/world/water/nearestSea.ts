import type { Ground } from "../terrain/Ground";

/** Metres each way the coast is felt for, to find which way it lies. */
const PROBE = 12;

/** The nearest sea: metres to its edge, negative out on it, and the way towards it. */
export type NearestSea = { away: number; towardX: number; towardZ: number };

/** Finds the sea from anywhere on land or water, by which way the coast comes closer. */
export function nearestSea(ground: Ground, x: number, z: number, out: NearestSea): void {
  out.away = ground.inlandAt(x, z);
  out.towardX = ground.inlandAt(x - PROBE, z) - ground.inlandAt(x + PROBE, z);
  out.towardZ = ground.inlandAt(x, z - PROBE) - ground.inlandAt(x, z + PROBE);
}
