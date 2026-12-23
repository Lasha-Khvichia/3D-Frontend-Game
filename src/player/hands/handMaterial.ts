import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";

/** One plain colour for a part of something held, with a little shine if it is `shiny`. */
export function handMaterial(
  scene: Scene,
  name: string,
  [r, g, b]: readonly [number, number, number],
  shiny = 0.05,
): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.diffuseColor = new Color3(r, g, b);
  material.specularColor = new Color3(shiny, shiny, shiny);
  return material;
}
