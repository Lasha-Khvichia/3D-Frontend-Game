import { circleBlocker, type GrassBlocker } from "../grassBlockers";
import { createSeededRandom, seedFromText } from "../houses/seededRandom";
import { treePlacements } from "../trees/treeLayout";
import type { TreeSpeciesName } from "../trees/treeSpecies";
import { FOREST_SHAPES, SHAPE_NUMBER } from "./forestShapes";
import type { ForestTree } from "./plantPlot";

/** The shapes each kind of the village's trees may be. */
const SHAPES: Record<TreeSpeciesName, readonly string[]> = {
  oak: ["oak-tall", "oak-wide"],
  birch: ["birch-tall", "birch-slim"],
  pine: ["spruce-old", "spruce-full"],
  willow: ["willow"],
};
/** They stand in the open, a little smaller than a forest's: least, and how much more at most. */
const SIZE = [0.66, 0.26] as const;
/** A trunk is this much wider where it meets the ground. */
const FLARE = 1.7;

/** A tree without the height it stands at, which is the ground's to say. */
export type VillageTree = Omit<ForestTree, "y">;

let standing: readonly VillageTree[] | null = null;

/**
 * The trees round the village, where `treeLayout` scattered them. They are
 * trees of the forests in all but where they stand, so the forests draw them:
 * planted with their plots, near and far, solid, and dressed by the year.
 */
export function villageTrees(): readonly VillageTree[] {
  standing ??= treePlacements().map(({ name, species, x, z }) => {
    const random = createSeededRandom(seedFromText(`village-${name}`));
    const shapes = SHAPES[species];
    const shape = SHAPE_NUMBER[shapes[Math.floor(random() * shapes.length)]!]!;
    const light = 0.86 + 0.26 * random();
    const warm = (random() - 0.5) * 0.2;
    return {
      ...{ x, z, shape, size: SIZE[0] + SIZE[1] * random(), turn: random() * Math.PI * 2 },
      tint: [light * (1 + warm), light * (1 + warm * 0.25), light * (1 - warm)],
    };
  });
  return standing;
}

/** The trunks as round things standing on the ground, for whoever has to walk round them. */
export function villageTrunks(): { x: number; z: number; radius: number }[] {
  return villageTrees().map(({ x, z, shape, size }) => ({
    ...{ x, z, radius: FOREST_SHAPES[shape]!.trunkRadius * size },
  }));
}

/** Passed to the grass, so none grows out of a trunk. */
export function trunkGrassBlockers(): GrassBlocker[] {
  return villageTrunks().map(({ x, z, radius }) => circleBlocker(x, z, radius * FLARE));
}
