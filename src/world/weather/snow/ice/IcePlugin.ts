import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { SNOW_BANDS } from "../snowAndIceHour";
import { snowField } from "../snowField";
import { ICE_GLSL, ICE_WGSL } from "./iceShaders";

/**
 * Water that freezes in the cold and thaws in the warm, and takes snow once it
 * can carry it. Attached by hand to the rivers' water and the sea's, always
 * with `waterSurface`: the waves' shader reads the sea's ice from here, and
 * this one the depth of the sea from there.
 */
class IcePlugin extends MaterialPluginBase {
  constructor(material: StandardMaterial) {
    super(material, "Ice", 180, { WATERICE: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "IcePlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["WATERICE"] = true;
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const vectors = SNOW_BANDS / 4;
    const ubo = [
      { name: "iceDeep", size: 4, type: "vec4", arraySize: vectors },
      { name: "snowDeep", size: 4, type: "vec4", arraySize: vectors },
      { name: "seaIce", size: 4, type: "vec4" },
    ];
    if (language === ShaderLanguage.WGSL) return { ubo };
    return {
      ubo,
      vertex: "uniform vec4 seaIce;",
      fragment: `uniform vec4 iceDeep[${vectors}];\nuniform vec4 snowDeep[${vectors}];\nuniform vec4 seaIce;`,
    };
  }

  override bindForSubMesh(
    uniformBuffer: UniformBuffer,
    _scene: unknown,
    _engine: AbstractEngine,
  ): void {
    uniformBuffer.updateArray("iceDeep", snowField.ice);
    uniformBuffer.updateArray("snowDeep", snowField.deep);
    uniformBuffer.updateFloat4("seaIce", ...snowField.seaIce);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    if (shaderType !== "fragment") return null;
    return language === ShaderLanguage.WGSL ? ICE_WGSL : ICE_GLSL;
  }
}

/** Lets water freeze with the winter. */
export function iceSurface(material: StandardMaterial): void {
  new IcePlugin(material);
}
