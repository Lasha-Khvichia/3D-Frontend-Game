import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { modelTexture } from "../../models/modelTexture";
import { frostSurface } from "../../seasons/FrostPlugin";
import { snowSurface } from "../../weather/snow/SnowGroundPlugin";

/**
 * The one material every crop wears, whatever its kind and stage: the ripening
 * is in each square's own colour. One material is one set of shaders, all
 * built behind the loading screen.
 *
 * Leaves are single sheets, so both sides are drawn; and never see-through, so
 * a field needs no sorting.
 */
export function createCropMaterial(scene: Scene): StandardMaterial {
  const material = new StandardMaterial("crops", scene);
  material.diffuseTexture = modelTexture(scene, "models/crops-colour.webp");
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  frostSurface(material);
  snowSurface(material, "foliage");
  return material;
}
