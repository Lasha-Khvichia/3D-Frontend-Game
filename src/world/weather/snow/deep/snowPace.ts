import type { SnowBed } from "./SnowBed";
import type { SnowTread } from "./SnowTread";

/** Metres of loose snow over the feet, and the share of normal speed a body keeps in it. */
const PACES = [
  [0.08, 1],
  [0.3, 0.74],
  [0.5, 0.52],
  [1, 0.24],
  [1.5, 0.12],
  [1.9, 0.07],
] as const;
/** Metres ahead of the body's middle the snow is felt: past the way it has already cleared. */
const FELT_AT = [0.55, 0.95] as const;

/**
 * How fast a body moves through the snow in front of it: hardly slowed by a
 * boot's depth, a crawl once it stands over the head. A trench already made
 * has nothing loose in it, so the way back is quick.
 */
export function paceThrough(
  tread: SnowTread,
  bed: SnowBed,
  x: number,
  z: number,
  towardX: number,
  towardZ: number,
  feet: number,
): number {
  let loose = 0;
  for (const away of FELT_AT) {
    const [atX, atZ] = [x + towardX * away, z + towardZ * away];
    loose = Math.max(loose, bed.heightAt(atX, atZ) + tread.standsAt(atX, atZ) - feet);
  }
  return paceIn(loose);
}

export function paceIn(loose: number): number {
  let [depth, pace] = PACES[0] as readonly [number, number];
  if (loose <= depth) return pace;
  for (const [deeper, slower] of PACES) {
    if (loose < deeper) return pace + ((slower - pace) * (loose - depth)) / (deeper - depth);
    [depth, pace] = [deeper, slower];
  }
  return pace;
}
