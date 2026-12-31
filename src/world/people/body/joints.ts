import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import table from "./joints.json";

/** A joint of the one skeleton every person shares. The names are Unreal's own. */
export type JointName = keyof typeof table;

export type Joint = {
  readonly name: JointName;
  /** Its parent's place in `JOINTS`, or -1 for the root. */
  readonly parent: number;
  /** Where it is while he stands with his arms held out, in metres from the ground between his feet. */
  readonly at: Vector3;
  /** The same, from its parent. */
  readonly offset: Vector3;
};

/**
 * Every joint, parents always before their children.
 *
 * Written by `tools/blender/villager/` together with the body. In this first stance no
 * joint is turned: each has the body's own directions, x to his right, y up and z
 * the way he faces. So a turn means the same at every joint, and all a pose needs
 * to know of the bones is where they are.
 */
export const JOINTS: readonly Joint[] = inOrder();

const PLACES = new Map(JOINTS.map((joint, index) => [joint.name, index]));

/** A joint's place in `JOINTS`. */
export function jointIndex(name: JointName): number {
  return PLACES.get(name)!;
}

function inOrder(): Joint[] {
  const names = Object.keys(table) as JointName[];
  const ordered: Joint[] = [];
  const add = (name: JointName): number => {
    const known = ordered.findIndex((joint) => joint.name === name);
    if (known >= 0) return known;
    const { parent: above, at } = table[name] as { parent: JointName | null; at: number[] };
    const parent = above === null ? -1 : add(above);
    const place = new Vector3(at[0], at[1], at[2]);
    const offset = parent < 0 ? place.clone() : place.subtract(ordered[parent]!.at);
    return ordered.push({ name, parent, at: place, offset }) - 1;
  };
  names.forEach(add);
  return ordered;
}
