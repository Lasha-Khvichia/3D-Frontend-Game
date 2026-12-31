import spans from "./pictureSpans.json";
import { FOREST_SHAPES } from "./forestShapes";

/**
 * Metres along a side of the square each shape's far pictures were taken in,
 * in the order of `FOREST_SHAPES`. Blender writes the file beside this one
 * together with the pictures.
 */
export const SPANS: readonly number[] = FOREST_SHAPES.map(({ name }) => {
  const metres = (spans as Readonly<Record<string, number>>)[name];
  if (metres === undefined) throw new Error(`no far pictures of ${name}`);
  return metres;
});
