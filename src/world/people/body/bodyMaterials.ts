import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Material } from "@babylonjs/core/Materials/material";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { modelTexture } from "../../models/modelTexture";

/** Below this much cover a point of the hair's picture is a gap between strands. */
const STRAND = 0.42;

/**
 * How much of his own colour a face shows in the shade by day, and in the dark.
 * The scene has no light thrown back from the ground and the walls, which is what lets
 * anybody see a face under a hat; a wall can do without it, a person cannot.
 */
const THROWN_BACK = 0.2;
const IN_THE_DARK = 0.015;

export type BodyMaterials = { readonly cloth: StandardMaterial; readonly hair: StandardMaterial };

/**
 * What he is drawn with: one material for his skin and everything he wears, one
 * for his hair, whose picture has gaps in it. Standard materials like every other
 * here, so clouds shade him and lamps light him.
 */
export function createBodyMaterials(scene: Scene, name: string): BodyMaterials {
  const cloth = new StandardMaterial(`${name}-cloth`, scene);
  cloth.diffuseTexture = modelTexture(scene, `models/${name}-colour.webp`);
  cloth.bumpTexture = modelTexture(scene, `models/${name}-relief.webp`);
  // glTF's way round, seen in the game's mirrored space.
  cloth.invertNormalMapX = true;
  cloth.specularColor = Color3.Black();
  // Cloth is a sheet: its inside shows at a cuff and under a hem.
  cloth.backFaceCulling = false;

  const hair = new StandardMaterial(`${name}-hair`, scene);
  const strands = modelTexture(scene, `models/${name}-hair.webp`);
  strands.hasAlpha = true;
  hair.diffuseTexture = strands;
  hair.specularColor = Color3.Black();
  hair.backFaceCulling = false;
  hair.transparencyMode = Material.MATERIAL_ALPHATEST;
  // Without this the cut reads the material's own alpha, never the picture's, and
  // every strand is a solid sheet: no error, only a beard of planks.
  hair.useAlphaFromDiffuseTexture = true;
  hair.alphaCutOff = STRAND;
  return { cloth, hair };
}

/** Sets the light thrown back at him: `day` is 0 at night and 1 with the sun well up. */
export function throwLightBack({ cloth, hair }: BodyMaterials, day: number): void {
  const level = IN_THE_DARK + (THROWN_BACK - IN_THE_DARK) * day;
  cloth.emissiveColor.setAll(level);
  hair.emissiveColor.setAll(level * 1.25);
}
