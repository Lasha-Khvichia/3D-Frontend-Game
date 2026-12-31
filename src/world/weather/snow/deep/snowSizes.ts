/** Metres a texel of pressed snow covers: a boot is about twelve of them long and four wide. */
export const PRESS_TEXEL = 0.025;
/** Texels along a side of one block of pressed snow, which is 1.6 m. */
export const BLOCK_TEXELS = 64;
export const BLOCK_METRES = BLOCK_TEXELS * PRESS_TEXEL;
/** Blocks along a side of the map the graphics card holds round the player: 51.2 m. */
export const MAP_BLOCKS = 32;
export const MAP_TEXELS = MAP_BLOCKS * BLOCK_TEXELS;
export const MAP_METRES = MAP_TEXELS * PRESS_TEXEL;
/** Metres one step of a stored level is worth: 16 bits hold 32 m to half a millimetre. The save counts in it too. */
export const LEVEL_UNIT = 32 / 65536;

/** Metres between samples of the ground under the snow, and samples along a side of its map. */
export const BED_SPACING = 0.5;
export const BED_SAMPLES = 128;
/** The ground's height is kept in 20 bits from this up, a millimetre a step: over a kilometre. */
export const BED_LOWEST = -40;
export const BED_UNIT = 1 / 1024;
/** The share of the snow a spot holds is kept in the other 12 bits, up to this: a drift holds more than fell. */
export const MOST_HELD = 1.25;
export const HOLD_UNIT = MOST_HELD / 4095;

/** The drawn snow: metres between corners in its rings, and how far each reaches. */
export const RINGS = [
  { spacing: 0.025, reach: 2.4 },
  { spacing: 0.05, reach: 4.8 },
  { spacing: 0.1, reach: 9.6 },
  { spacing: 0.2, reach: 19.2 },
  { spacing: 0.4, reach: 25.6 },
] as const;
/** The rings move in jumps of this, so every corner stays on the same place in the world. */
export const RING_JUMP = 0.4;
/** Inside this the far ground is not raised at all; from the second on it is raised in full. */
export const RAISED_FROM = 12.5;
export const RAISED_BY = 18.5;
/** Where the drawn snow bends down into the raised ground, and where it is under it. */
export const EDGE_FROM = 23.6;
export const EDGE_AT = 25.2;
