import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Scene } from "@babylonjs/core/scene";
import { wetField } from "../../wet/wetField";
import { snowField } from "../snowField";
import type { SnowBed } from "./SnowBed";
import { bindSnowfall, snowfallUniforms } from "./snowfallUniforms";
import { STANDING_SNOW_GLSL } from "./standingSnowGlsl";
import { STANDING_SNOW_WGSL } from "./standingSnowWgsl";

/**
 * Stands a flat sheet up as the snow that lies there, with everything that
 * has been trodden, dug and piled in it. It only shapes and lights the snow:
 * lamps, clouds, mist and shadows are the standard material's own.
 */
export class StandingSnowPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly bed: SnowBed,
  ) {
    super(material, "StandingSnow", 180, { STANDINGSNOW: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "StandingSnowPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["STANDINGSNOW"] = true;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("snowBed", "snowSlopes", "snowPress");
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const { ubo, declared } = snowfallUniforms();
    ubo.push({ name: "snowSun", size: 4, type: "vec4" });
    if (language === ShaderLanguage.WGSL) return { ubo };
    const all = `${declared}\nuniform vec4 snowSun;`;
    return { ubo, vertex: all, fragment: all };
  }

  override bindForSubMesh(uniforms: UniformBuffer, _scene: Scene, _engine: AbstractEngine): void {
    bindSnowfall(uniforms);
    const { toSun, sunStrength } = wetField;
    uniforms.updateFloat4("snowSun", toSun.x, toSun.y, toSun.z, sunStrength);
    uniforms.setTexture("snowBed", this.bed.texture);
    uniforms.setTexture("snowSlopes", this.bed.slopes);
    uniforms.setTexture("snowPress", snowField.press);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? STANDING_SNOW_WGSL : STANDING_SNOW_GLSL;
    if (shaderType === "vertex") return code.vertex;
    return shaderType === "fragment" ? code.fragment : null;
  }
}
