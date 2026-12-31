import { Constants } from "@babylonjs/core/Engines/constants";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Scene } from "@babylonjs/core/scene";
import { frostSurface } from "../seasons/FrostPlugin";
import { snowSurface } from "../weather/snow/SnowGroundPlugin";
import { PICTURES } from "./farPictureLayout";
import { FAR_TREE_GLSL, SHAPES } from "./farTreeGlsl";
import { FAR_TREE_WGSL } from "./farTreeWgsl";

/** What the year and the settings change about every far tree at once. */
export type FarLook = {
  /** Each shape's leaf colour, and its share of leaves still on. */
  readonly leaf: number[];
  /** Each shape's bark, and the metres its picture is across. */
  readonly bark: number[];
  /** Metres from the eye over which the pictures come in. */
  readonly range: [number, number];
};

/**
 * Draws trees as pictures turned to the eye (`farTreeGlsl.ts`), in both shader
 * languages. It runs before the frost and the snow, which lie on what it draws.
 */
class FarTreePlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly look: FarLook,
    private readonly pictures: Texture,
  ) {
    super(material, "FarTree", 140, { FARTREE: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "FarTreePlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["FARTREE"] = true;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("farPictures");
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const ubo = [
      { name: "farEye", size: 4, type: "vec4" },
      { name: "farRange", size: 4, type: "vec4" },
      { name: "farLeaf", size: 4, type: "vec4", arraySize: SHAPES },
      { name: "farBark", size: 4, type: "vec4", arraySize: SHAPES },
    ];
    if (language === ShaderLanguage.WGSL) return { ubo };
    const arrays = `uniform vec4 farLeaf[${SHAPES}];\nuniform vec4 farBark[${SHAPES}];`;
    return { ubo, vertex: `uniform vec4 farEye;\nuniform vec4 farRange;\n${arrays}` };
  }

  override bindForSubMesh(uniforms: UniformBuffer, scene: Scene): void {
    const eye = scene.activeCamera!.globalPosition;
    uniforms.updateFloat4("farEye", eye.x, eye.y, eye.z, 0);
    uniforms.updateFloat4("farRange", this.look.range[0], this.look.range[1], 0, 0);
    uniforms.updateArray("farLeaf", this.look.leaf);
    uniforms.updateArray("farBark", this.look.bark);
    uniforms.setTexture("farPictures", this.pictures);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? FAR_TREE_WGSL : FAR_TREE_GLSL;
    if (shaderType === "vertex") return code.vertex;
    return shaderType === "fragment" ? code.fragment : null;
  }
}

export function farTreeMaterial(scene: Scene, look: FarLook): StandardMaterial {
  const pictures = new Texture(`${import.meta.env.BASE_URL}${PICTURES}`, scene, { invertY: false });
  pictures.wrapU = pictures.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  // Each is turned to the eye, so none is ever seen slantwise.
  pictures.anisotropicFilteringLevel = 1;
  const material = new StandardMaterial("far-trees", scene);
  material.specularColor = Color3.Black();
  material.backFaceCulling = false;
  new FarTreePlugin(material, look, pictures);
  frostSurface(material);
  snowSurface(material, "foliage");
  return material;
}
