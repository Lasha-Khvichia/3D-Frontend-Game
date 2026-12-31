import { Color3 } from "@babylonjs/core/Maths/math.color";

/** The kinds of tree, as the year knows them: what they turn, when they flower, and whether they drop their leaves. */
export type TreeSpeciesName = "oak" | "birch" | "pine" | "willow";

/** Each kind's leaves in summer. Copy one before writing to it (`leafColourAt`). */
export const SUMMER_LEAVES: Readonly<Record<TreeSpeciesName, Color3>> = {
  oak: new Color3(0.24, 0.42, 0.15),
  birch: new Color3(0.42, 0.58, 0.2),
  pine: new Color3(0.15, 0.31, 0.16),
  willow: new Color3(0.36, 0.5, 0.19),
};
