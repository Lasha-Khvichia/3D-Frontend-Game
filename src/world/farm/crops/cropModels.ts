/** How far each detail level is drawn on High, in metres, nearest first. */
type Levels = readonly { readonly name: "near" | "mid" | "far"; readonly until: number }[];

/** As far as the soil itself is laid. */
const AS_FAR_AS_THE_SOIL = 140;

const near = (until: number) => ({ name: "near", until }) as const;
const mid = (until: number) => ({ name: "mid", until }) as const;
const far = { name: "far", until: AS_FAR_AS_THE_SOIL } as const;

/**
 * Every model in `crops.glb` and its detail levels, built by
 * `tools/blender/build_crops.py`: a mesh there is called `<model>-<level>`.
 *
 * A standing square of grain is 1,416 triangles close to, 216 past 7 m and 60
 * past 26 m, so a thousand squares round the player are about 400,000 in all,
 * two thirds of the grass. What is a few centimetres high simply stops being drawn.
 */
export const CROP_MODELS = {
  seed: [near(8)],
  sprout: [near(9), mid(45)],
  leafy: [near(7), mid(26), far],
  "barley-ear": [near(7), mid(26), far],
  "barley-ripe": [near(7), mid(26), far],
  "rye-ear": [near(7), mid(26), far],
  "rye-ripe": [near(7), mid(26), far],
  "turnip-sprout": [near(20)],
  "turnip-leafy": [near(9), mid(80)],
  "turnip-ripe": [near(9), mid(AS_FAR_AS_THE_SOIL)],
} as const satisfies Record<string, Levels>;

export type CropModel = keyof typeof CROP_MODELS;
