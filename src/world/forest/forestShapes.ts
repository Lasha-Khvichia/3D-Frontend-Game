import type { TreeSpeciesName } from "../trees/treeSpecies";

/** One tree of the forests: every tree of this shape is a copy of it, turned and sized. */
export type ForestShape = {
  /** What `trees.glb` calls it. */
  readonly name: string;
  /** Whose bark and leaves it wears, and so whose year it lives. */
  readonly wears: TreeSpeciesName;
  /** The trunk a player walks into, in metres: how thick, and how high before it is only branches. */
  readonly trunkRadius: number;
  readonly trunkTo: number;
  /** How far its branches reach from the trunk. */
  readonly reach: number;
  /** Low enough to be passed through, and too small to be drawn far off. */
  readonly bush: boolean;
};

const shape = (
  name: string,
  wears: TreeSpeciesName,
  trunkRadius: number,
  trunkTo: number,
  reach: number,
  bush = false,
): ForestShape => ({ name, wears, trunkRadius, trunkTo, reach, bush });

/**
 * The shapes the forests are planted from. Two to a kind, turned and sized
 * anew for every tree, are enough that nobody finds the copies. A tree's
 * number in the forest is its place in this list.
 *
 * They are made in Blender: `tools/blender/trees/tree_forms.py` has the same
 * names in the same order, and the same trunks. Change both together.
 */
export const FOREST_SHAPES: readonly ForestShape[] = [
  shape("oak-tall", "oak", 0.3, 7, 4.3),
  shape("oak-wide", "oak", 0.36, 6.1, 5.5),
  shape("birch-tall", "birch", 0.17, 7.5, 2.5),
  shape("birch-slim", "birch", 0.13, 6.2, 2),
  shape("spruce-old", "pine", 0.25, 10.2, 3.3),
  shape("spruce-full", "pine", 0.19, 7.7, 2.9),
  shape("willow", "willow", 0.34, 5.2, 4.3),
  shape("hazel", "birch", 0.035, 1.2, 1.2, true),
];

/** Each shape's place in the list, by its name. */
export const SHAPE_NUMBER: Readonly<Record<string, number>> = Object.fromEntries(
  FOREST_SHAPES.map(({ name }, number) => [name, number]),
);
