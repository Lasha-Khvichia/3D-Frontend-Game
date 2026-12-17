/** Metres. The same numbers `tools/blender/build_barrel.py` builds the barrel from. */
export const BARREL_HEIGHT = 0.9;
export const BARREL_RADIUS = 0.335;

/**
 * The barrel's detail levels and how far each is drawn on High, in metres.
 *
 * Seen at 1080 lines, a barrel is 694 pixels tall at a metre, so 69 at 10 m
 * and 20 at 35 m. `mid` has 14 sides, whose flats cut 8 mm off the round: half
 * a pixel at 10 m. `far` has 8, which cut 26 mm: half a pixel at 35 m. Past
 * 150 m a barrel is four pixels, and the houses lose their own trim there too.
 */
export const BARREL_LEVELS = [
  { name: "near", until: 10 },
  { name: "mid", until: 35 },
  { name: "far", until: 150 },
] as const;
