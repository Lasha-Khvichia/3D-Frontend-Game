import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Scene } from "@babylonjs/core/scene";
import type { WeatherState } from "../../weather/weatherState";
import { CROP_WIND_GLSL, CROP_WIND_WGSL } from "./cropWindCode";

/** Metres the top of a metre-high stem leans, for each metre a second of wind; and the most. */
const LEAN = 0.022;
const MOST = 0.3;

/**
 * Bends every crop with the weather's wind, in both shader languages. One
 * clock for the whole field, moved in the simulation step, so a paused field
 * stands still.
 */
export class CropWindPlugin extends MaterialPluginBase {
  private readonly wind = { x: 0, z: 0, seconds: 0 };

  constructor(material: StandardMaterial) {
    super(material, "CropWind", 140, { CROPWIND: false });
    this._enable(true);
  }

  update(seconds: number): void {
    this.wind.seconds += seconds;
  }

  /** The same heading the trees, the clouds and the chimney smoke go. */
  setWeather({ wind, heading }: Readonly<WeatherState>): void {
    const lean = Math.min(MOST, wind * LEAN);
    this.wind.x = Math.sin(heading) * lean;
    this.wind.z = Math.cos(heading) * lean;
  }

  override getClassName(): string {
    return "CropWindPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["CROPWIND"] = true;
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const ubo = [{ name: "cropWind", size: 4, type: "vec4" }];
    if (language === ShaderLanguage.WGSL) return { ubo };
    return { ubo, vertex: "uniform vec4 cropWind;" };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer, _scene: Scene, _engine: AbstractEngine) {
    const { x, z, seconds } = this.wind;
    uniformBuffer.updateFloat4("cropWind", x, z, seconds, 0);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    if (shaderType !== "vertex") return null;
    return language === ShaderLanguage.WGSL ? CROP_WIND_WGSL : CROP_WIND_GLSL;
  }
}
