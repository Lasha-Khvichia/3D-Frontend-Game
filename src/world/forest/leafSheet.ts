/**
 * The sheet of twigs every crown is hung with, as
 * `tools/blender/trees/leaf_pictures.py` painted it: eight tiles, four across.
 *
 * It is numbers and not a colour. Red and green are how light the leaves are
 * against their own colour, blue is the bare twigs, and alpha is each leaf's
 * turn to fall (`leavesLeft`). `leafSheetCode.ts` makes a picture of them.
 */
export const LEAF_SHEET = "models/tree-leaves.webp";
export const SHEET_WIDE = 2048;
export const SHEET_HIGH = 1024;
/** A point of the sheet that is solid all round: what wood reads, where wood and leaves share one mesh. */
export const SOLID_UV = [1873.5 / SHEET_WIDE, 890.5 / SHEET_HIGH] as const;

/** The painter's numbers for the first leaf to come down, and the last. */
const FIRST_TO_FALL = 0.52;
const LAST_TO_FALL = 0.94;
/** Below this nothing is a leaf, only the soft edge of one. */
export const EDGE = 0.36;
/** Over the last leaf's number: a bare tree. */
const NONE = 0.97;
/** Share of the leaves still on under which the edges of the rest stay as soft as the sheet has them. */
const THINNING = 0.8;
/** Share of its twigs a tree always keeps: in winter they are the ends of its branches. */
const TWIGS_KEPT = 0.5;

/** How a crown with only so much of its leaves on is drawn. */
export type LeavesLeft = {
  /** Share of its twigs drawn. */
  readonly twigs: number;
  /** The number under which a leaf on them has fallen. */
  readonly cutOff: number;
  /** Share of the leaves on those twigs that still hang. */
  readonly on: number;
};

/**
 * A crown loses its leaves two ways at once: some twigs go, which costs less
 * to draw, and the leaves on the others come down one by one, which is what
 * is seen. The twigs that stay carry the bare crown through the winter.
 */
export function leavesLeft(share: number): LeavesLeft {
  const twigs = Math.max(TWIGS_KEPT, Math.sqrt(share));
  const on = share / twigs;
  if (on <= 0) return { twigs, cutOff: NONE, on: 0 };
  const turn = LAST_TO_FALL - (LAST_TO_FALL - FIRST_TO_FALL) * Math.min(on, THINNING);
  if (on <= THINNING) return { twigs, cutOff: turn, on };
  return { twigs, cutOff: turn + (EDGE - turn) * ((on - THINNING) / (1 - THINNING)), on };
}
