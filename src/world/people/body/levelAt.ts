import type { Level } from "./loadBody";

/** Metres to which each level is drawn on High. Past the last they are a few pixels, and are not. */
const DRAWN_TO: readonly (readonly [Level, number])[] = [
  ["near", 9],
  ["mid", 34],
  ["far", 170],
];

/** How finely to draw somebody `away` metres off; `reach` is the menu's Model detail. */
export function levelAt(away: number, reach: number): Level | null {
  return DRAWN_TO.find(([, until]) => away < until * reach)?.[0] ?? null;
}
