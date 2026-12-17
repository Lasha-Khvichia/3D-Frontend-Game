import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { GRASS_TINT_GLSL, GRASS_TINT_WGSL } from "./grassTintCode";

/**
 * Gives every blade its own shade (`grassTintCode.ts`), in both shader
 * languages. Attached by hand where the blade's material is made; it runs
 * before the wet grass (priority 145), so rain darkens the shade it gives.
 */
class GrassTintPlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, "GrassTint", 145, { GRASSTINT: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "GrassTintPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["GRASSTINT"] = true;
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? GRASS_TINT_WGSL : GRASS_TINT_GLSL;
    if (shaderType === "vertex") return code.vertex;
    if (shaderType === "fragment") return code.fragment;
    return null;
  }
}

/** Gives a grass blade's material a shade for every blade. */
export function grassTint(material: StandardMaterial): void {
  new GrassTintPlugin(material);
}
