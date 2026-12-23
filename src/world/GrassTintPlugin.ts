import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { GRASS_TINT_GLSL, GRASS_TINT_WGSL } from "./grassTintCode";

/** Where the player stands: every blade measures itself from here. Written by `Meadow` each step. */
export const grassEye = new Vector3();

/**
 * Gives every blade its own shade (`grassTintCode.ts`), in both shader
 * languages. Attached by hand where the blade's material is made; it runs
 * before the wet grass (priority 145), so rain darkens the shade it gives.
 */
class GrassTintPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly reach: number,
  ) {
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

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const ubo = [{ name: "bladeEye", size: 4, type: "vec4" }];
    return language === ShaderLanguage.WGSL ? { ubo } : { ubo, vertex: "uniform vec4 bladeEye;" };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.updateFloat4("bladeEye", grassEye.x, grassEye.y, grassEye.z, this.reach);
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

/** Gives a grass blade's material a shade for every blade, and no blade past `reach` metres. */
export function grassTint(material: StandardMaterial, reach: number): void {
  new GrassTintPlugin(material, reach);
}
