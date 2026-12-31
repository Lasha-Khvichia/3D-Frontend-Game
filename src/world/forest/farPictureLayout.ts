/**
 * How the far trees' pictures lie in their one sheet, as
 * `tools/blender/trees/far_pictures.py` laid them. Each shape is there from
 * eight sides at each of three heights. The pictures level with the tree come
 * first and are twice as fine: they are what a walker sees.
 *
 * It is numbers and not a colour. Red is how much of a point is leaf, green
 * how light it is, and blue how much of it is wood once the leaves are off.
 */
export const PICTURES = "models/tree-pictures.webp";
export const SHEET = { wide: 4096, high: 1536 } as const;
export const SIDES = 8;
/** Radians the viewer is above the tree: level with it, over it, and far over it. */
export const HEIGHTS = [0, 0.55, 1.12] as const;
/** Between which the picture changes from one height to the next. */
export const HEIGHT_CHANGES = [0.27, 0.83] as const;
/** Texels along a side of a picture level with the tree, and of the others. */
export const FINE = 256;
export const COARSE = 128;
/** Texels from the sheet's top to the first of the others. */
export const COARSE_FROM = 1024;
/** Share of a picture under the foot of the tree, for roots that go into a slope. */
export const UNDER_FOOT = 0.06;
/** Light is written as a share of this, so that the lightest leaves can be lighter than their colour. */
export const LIGHTEST = 1.25;
