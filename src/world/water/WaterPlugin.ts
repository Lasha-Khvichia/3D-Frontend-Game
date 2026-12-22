import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Scene } from "@babylonjs/core/scene";
import { wetField } from "../weather/wet/wetField";
import { createFineWater } from "./createFineWater";
import { waterField } from "./waterField";
import { WATER_GLSL } from "./waterGlsl";
import { WATER_WGSL } from "./waterWgsl";
import { SEA_WAVES } from "./waveSpectrum";

const VECTORS = [
  "seaForm",
  "waterDrift",
  "waterPoolArea",
  "waterHorizon",
  "waterZenith",
  "waterSun",
] as const;
const SEA_VECTORS = ["seaBed", "seaAnchor"] as const;
const SEA_ARRAYS = ["seaWaves", "seaLeans"] as const;

/** One tile of fine water for each scene, shared by every water in it. */
const fineWater = new WeakMap<Scene, BaseTexture>();

function fineWaterOf(scene: Scene): BaseTexture {
  const made = fineWater.get(scene) ?? createFineWater(scene);
  fineWater.set(scene, made);
  return made;
}

/**
 * Water that moves: small roughness carried by the wind, the rings the player
 * makes, foam, and the sky mirrored at a low angle. The sea adds the waves,
 * the wash up the beach and the shallows' clear edge.
 *
 * It runs after `RiverIcePlugin` (180): ice hides water by its alpha, and
 * that is how much of all this a frozen river still shows.
 */
class WaterPlugin extends MaterialPluginBase {
  private readonly fine: BaseTexture;

  constructor(
    material: StandardMaterial,
    private readonly sea: boolean,
  ) {
    super(material, "Water", 190, { WATERSURFACE: false, WATERSEA: false });
    this.fine = fineWaterOf(material.getScene());
    this._enable(true);
  }

  override getClassName(): string {
    return "WaterPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["WATERSURFACE"] = true;
    defines["WATERSEA"] = this.sea;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("waterFine", "waterPool");
    if (this.sea) samplers.push("waterBed");
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const ubo: { name: string; size: number; type: string; arraySize?: number }[] = [];
    const declared: string[] = [];
    for (const name of this.sea ? [...VECTORS, ...SEA_VECTORS] : VECTORS) {
      ubo.push({ name, size: 4, type: "vec4" });
      declared.push(`uniform vec4 ${name};`);
    }
    for (const name of this.sea ? SEA_ARRAYS : []) {
      ubo.push({ name, size: 4, type: "vec4", arraySize: SEA_WAVES });
      declared.push(`uniform vec4 ${name}[${SEA_WAVES}];`);
    }
    if (language === ShaderLanguage.WGSL) return { ubo };
    return { ubo, vertex: declared.join("\n"), fragment: declared.join("\n") };
  }

  override bindForSubMesh(uniforms: UniformBuffer, _scene: Scene, _engine: AbstractEngine): void {
    const field = waterField;
    const { sky, zenith, toSun } = wetField;
    const [nearX, nearZ, wideX, wideZ] = field.drift;
    uniforms.updateFloat4("seaForm", field.rise, field.swash, field.whitecaps, field.roughness);
    uniforms.updateFloat4("waterDrift", nearX, nearZ, wideX, wideZ);
    const { poolX, poolZ, poolSize, poolShown } = field;
    uniforms.updateFloat4("waterPoolArea", poolX, poolZ, poolSize, field.pool ? poolShown : 0);
    uniforms.updateFloat4("waterHorizon", sky.r, sky.g, sky.b, field.fromBelow ? 0 : 1);
    uniforms.updateFloat4("waterZenith", zenith.r, zenith.g, zenith.b, 0);
    const level = Math.hypot(toSun.x, toSun.z) || 1;
    uniforms.updateFloat4("waterSun", toSun.x / level, toSun.z / level, 0, 0);
    uniforms.setTexture("waterFine", this.fine);
    uniforms.setTexture("waterPool", field.pool ?? this.fine);
    if (!this.sea) return;
    uniforms.updateFloat4("seaBed", field.bedX, field.bedZ, field.bedSize, field.swashPhase);
    uniforms.updateFloat4("seaAnchor", field.anchorX, field.anchorZ, 0, 0);
    uniforms.updateArray("seaWaves", field.waves);
    uniforms.updateArray("seaLeans", field.leans);
    uniforms.setTexture("waterBed", field.bed ?? this.fine);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? WATER_WGSL : WATER_GLSL;
    if (shaderType === "vertex") return code.vertex;
    return shaderType === "fragment" ? code.fragment : null;
  }
}

/** Makes a material moving water. `sea` adds the waves: only a mesh with vertices enough shows them. */
export function waterSurface(material: StandardMaterial, sea: boolean): void {
  new WaterPlugin(material, sea);
}
