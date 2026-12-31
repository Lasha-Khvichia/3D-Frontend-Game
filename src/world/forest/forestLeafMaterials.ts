import { Constants } from "@babylonjs/core/Engines/constants";
import { Material } from "@babylonjs/core/Materials/material";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { frostSurface } from "../seasons/FrostPlugin";
import { LEAF_WIND, type TreeWind } from "../trees/TreeWind";
import type { TreeSpeciesName } from "../trees/treeSpecies";
import { snowSurface } from "../weather/snow/SnowGroundPlugin";
import { BARK_SEEN } from "./forestBarks";
import { EDGE, LEAF_SHEET } from "./leafSheet";
import { LeafSheetPlugin, type CrownLook } from "./LeafSheetPlugin";

/** Twigs are younger wood than the trunk, and darker. */
const TWIGS = 0.72;

/** One kind's leaves: the material, whose colour the season writes, and what is left on the twigs. */
export type CrownMaterial = { readonly material: StandardMaterial; readonly look: CrownLook };

export type ForestLeaves = {
  readonly bySpecies: Readonly<Record<TreeSpeciesName, CrownMaterial>>;
  /** What the shadow maps cut the leaves out by. */
  readonly forShadows: StandardMaterial;
};

/** What the trees' leaves are drawn with: the sheet of painted twigs, in each kind's colour. */
export function forestLeafMaterials(scene: Scene, wind: TreeWind): ForestLeaves {
  const sheet = new Texture(`${import.meta.env.BASE_URL}${LEAF_SHEET}`, scene, { invertY: false });
  sheet.hasAlpha = true;
  sheet.wrapU = sheet.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  // Most cards are seen slantwise, where one plain read smears the leaves into a plate.
  sheet.anisotropicFilteringLevel = 4;
  const material = (name: string): StandardMaterial => {
    const made = new StandardMaterial(name, scene);
    made.diffuseTexture = sheet;
    made.specularColor = Color3.Black();
    made.backFaceCulling = false;
    return made;
  };
  const leaves = (species: TreeSpeciesName): CrownMaterial => {
    const made = material(`forest-leaf-${species}`);
    // The sheet's alpha is no edge to cut by: the plugin does the cutting.
    made.transparencyMode = Material.MATERIAL_OPAQUE;
    const look: CrownLook = { cutOff: EDGE, on: 1, twig: BARK_SEEN[species].scale(TWIGS) };
    new LeafSheetPlugin(made, look);
    frostSurface(made);
    snowSurface(made, "foliage");
    wind.applyTo(made, LEAF_WIND);
    return { material: made, look };
  };
  const forShadows = material("forest-shadow");
  forShadows.alphaCutOff = EDGE;
  return {
    bySpecies: {
      ...{ oak: leaves("oak"), birch: leaves("birch") },
      ...{ pine: leaves("pine"), willow: leaves("willow") },
    },
    forShadows,
  };
}
