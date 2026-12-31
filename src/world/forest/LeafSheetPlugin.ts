import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Color3 } from "@babylonjs/core/Maths/math.color";
import { LEAF_SHEET_GLSL, LEAF_SHEET_WGSL } from "./leafSheetCode";

/** What the year changes about one kind's crowns, and the colour of its bare twigs. */
export type CrownLook = {
  /** The number under which a leaf has fallen (`leavesLeft`). */
  cutOff: number;
  /** The share of leaves still hanging. */
  on: number;
  readonly twig: Color3;
};

/**
 * Draws the leaf sheet's numbers as leaves and twigs, in both shader languages.
 * It runs before the frost and the snow, which lie on what it draws.
 */
export class LeafSheetPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly look: CrownLook,
  ) {
    super(material, "LeafSheet", 140, { LEAFSHEET: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "LeafSheetPlugin";
  }

  /** Without this it silently does not attach on WebGPU. */
  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["LEAFSHEET"] = true;
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const ubo = [
      { name: "leafLook", size: 4, type: "vec4" },
      { name: "leafTwig", size: 4, type: "vec4" },
    ];
    if (language === ShaderLanguage.WGSL) return { ubo };
    return { ubo, fragment: "uniform vec4 leafLook;\nuniform vec4 leafTwig;" };
  }

  override bindForSubMesh(uniforms: UniformBuffer): void {
    const { cutOff, on, twig } = this.look;
    uniforms.updateFloat4("leafLook", cutOff, on, 0, 0);
    uniforms.updateFloat4("leafTwig", twig.r, twig.g, twig.b, 1);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    if (shaderType !== "fragment") return null;
    return language === ShaderLanguage.WGSL ? LEAF_SHEET_WGSL : LEAF_SHEET_GLSL;
  }
}
