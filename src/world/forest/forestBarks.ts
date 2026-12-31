import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { Texture } from "@babylonjs/core/Materials/Textures/texture";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { modelTexture } from "../models/modelTexture";
import { frostSurface } from "../seasons/FrostPlugin";
import { WOOD_WIND, type TreeWind } from "../trees/TreeWind";
import type { TreeSpeciesName } from "../trees/treeSpecies";
import { snowSurface } from "../weather/snow/SnowGroundPlugin";
import type { Tier } from "./forestModels";

/** How dark each photographed bark is drawn: photographs of bark are taken in full light. */
const DARKENED = 0.82;
/** What each bark comes to from far off: the average of its picture, as dark as it is drawn. */
export const BARK_SEEN: Readonly<Record<TreeSpeciesName, Color3>> = {
  oak: new Color3(0.426, 0.384, 0.3).scale(DARKENED),
  birch: new Color3(0.773, 0.751, 0.707).scale(DARKENED),
  pine: new Color3(0.341, 0.315, 0.274).scale(DARKENED),
  willow: new Color3(0.373, 0.339, 0.308).scale(DARKENED),
};

type Barks = Record<Tier, StandardMaterial> & { relief: Texture | null };

/**
 * The barks of the trees, from photographs (`tools/blender/trees/bark_pictures.py`):
 * two materials to a kind, which share the picture. Only the one for the trees
 * close by has the ridges as bumps in the light; past those nobody can see
 * them, and they would cost a picture read for every point of wood.
 */
export class ForestBarks {
  private readonly made = new Map<TreeSpeciesName, Barks>();
  private rough = true;

  constructor(
    private readonly scene: Scene,
    private readonly wind: TreeWind,
  ) {}

  of(species: TreeSpeciesName, tier: Tier): StandardMaterial {
    let barks = this.made.get(species);
    if (!barks) {
      const picture = this.picture(`models/tree-bark-${species}.webp`);
      barks = {
        close: this.material(`bark-${species}-close`, picture),
        mid: this.material(`bark-${species}-mid`, picture),
        relief: null,
      };
      this.made.set(species, barks);
      this.roughen(species, barks);
    }
    return barks[tier];
  }

  /** The ridges cost a second picture. Without them it is never fetched. */
  setRough(on: boolean): void {
    this.rough = on;
    for (const [species, barks] of this.made) this.roughen(species, barks);
  }

  private roughen(species: TreeSpeciesName, barks: Barks): void {
    if (this.rough) barks.relief ??= this.picture(`models/tree-bark-${species}-relief.webp`);
    barks.close.bumpTexture = this.rough ? barks.relief : null;
  }

  private picture(path: string): Texture {
    const texture = modelTexture(this.scene, path);
    // Bark goes on up the trunk, where a barrel's picture ends at its rim.
    texture.wrapV = texture.wrapU;
    return texture;
  }

  private material(name: string, picture: Texture): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.diffuseTexture = picture;
    material.diffuseColor = new Color3(DARKENED, DARKENED, DARKENED);
    // Specular on bark under a moving sun reads as wet plastic.
    material.specularColor = Color3.Black();
    // The relief is glTF's way round, seen in the game's mirrored space.
    material.invertNormalMapX = true;
    // Snow settles along the tops of the branches.
    frostSurface(material);
    snowSurface(material);
    this.wind.applyTo(material, WOOD_WIND);
    return material;
  }
}
