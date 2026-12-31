import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { bindSnowfall, snowfallUniforms } from "../deep/snowfallUniforms";
import { ROOF_LIP, ROOF_RIDGE } from "./createRoofSnow";
import { ROOF_SNOW_GLSL } from "./roofSnowGlsl";
import { ROOF_SNOW_WGSL } from "./roofSnowWgsl";

/** Lifts the sheet laid on the roofs to the depth of the snow, and lights it as snow. */
export class RoofSnowPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, "RoofSnow", 180, { ROOFSNOW: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "RoofSnowPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["ROOFSNOW"] = true;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(ROOF_LIP, ROOF_RIDGE);
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const { ubo, declared } = snowfallUniforms();
    if (language === ShaderLanguage.WGSL) return { ubo };
    return { ubo, vertex: declared, fragment: declared };
  }

  override bindForSubMesh(uniforms: UniformBuffer): void {
    bindSnowfall(uniforms);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? ROOF_SNOW_WGSL : ROOF_SNOW_GLSL;
    if (shaderType === "vertex") return code.vertex;
    return shaderType === "fragment" ? code.fragment : null;
  }
}
