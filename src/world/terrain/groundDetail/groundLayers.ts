/**
 * The four layers of the ground strips, in strip order: the same order as the
 * shares `terrainSurface` gives each vertex. Change the order here and in
 * `tools/blender/build_ground_textures.py` together, or roads turn to sand.
 *
 * `tile` is how many metres one texture square covers on the ground. The scans
 * are 1.5 to 2.7 m of real ground; rock is stretched over more, because a
 * mountainside seen from a valley repeats long before a meadow underfoot does.
 * `colour` is how strongly the scan's light and dark change the ground's own
 * colour: 0 leaves the plain colour, 1 is the scan at full contrast.
 */
export const GROUND_LAYERS = [
  { name: "meadow", tile: 3, colour: 0.8 },
  { name: "road", tile: 3.5, colour: 0.9 },
  { name: "sand", tile: 3, colour: 0.5 },
  { name: "rock", tile: 7, colour: 1 },
] as const;

/** How far the scans' bumps tilt the light. 1 is the scan's own depth. */
export const RELIEF_STRENGTH = 1.2;
/**
 * Where two surfaces meet, the higher texel wins — sand fills the cracks in
 * rock, grass grows out of the low places in a road — instead of the two
 * fading through each other. How much a texel's height counts against the
 * share of its surface, and over what range the two still mix.
 */
export const HEIGHT_WEIGHT = 0.5;
export const BLEND_DEPTH = 0.2;

/**
 * Metres from the eye over which the scans fade out. Past the far end the
 * ground is exactly its painted colour and reads no texture at all, which is
 * also most of the pixels on screen. Further off, one texture square is a few
 * texels, and a mountainside of them shows as a regular grid.
 */
export const FADE_FROM = 50;
export const FADE_TO = 150;

/** The strips, served from `public/`. */
export const COLOUR_STRIP = "textures/ground/ground-colour.webp";
export const RELIEF_STRIP = "textures/ground/ground-relief.webp";
