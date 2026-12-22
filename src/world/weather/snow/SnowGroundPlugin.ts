import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { Scene } from "@babylonjs/core/scene";
import { bindSnowfall, snowfallUniforms } from "./deep/snowfallUniforms";
import { snowField } from "./snowField";
import { SNOW_GROUND_GLSL } from "./snowGroundGlsl";
import { SNOW_GROUND_WGSL } from "./snowGroundWgsl";

/** What a material is to the snow: open ground, leaves and needles, or anything else it lies on. */
export type SnowedThing = "ground" | "foliage" | "thing";

let untrodden: RawTexture | null = null;

/** An empty map, for before the snow system is built. */
function nothingPressed(scene: Scene): RawTexture {
  untrodden ??= RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false, false, 1);
  return untrodden;
}

/**
 * Snow lying on the ground and on everything that faces the sky.
 *
 * It paints them, and lifts the ground by the snow that stands on it further
 * than a few metres from the player. On the ground it must come **after
 * `WetGroundPlugin`** (priority 180 against 170): it reaches into that
 * plugin's `wetAmount` and `wetPuddle` to take them over where snow lies,
 * because snow is not wet ground. Attach both or neither.
 */
class SnowGroundPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly on: SnowedThing,
  ) {
    const defines = { SNOWGROUND: false, SNOWFOLIAGE: false, SNOWRAISED: false };
    super(material, "SnowGround", 180, defines);
    this._enable(true);
  }

  override getClassName(): string {
    return "SnowGroundPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines["SNOWGROUND"] = true;
    defines["SNOWFOLIAGE"] = this.on === "foliage";
    defines["SNOWRAISED"] = this.on === "ground";
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("snowPress");
  }

  override getUniforms(language: ShaderLanguage = ShaderLanguage.GLSL) {
    const { ubo, declared } = snowfallUniforms();
    if (language === ShaderLanguage.WGSL) return { ubo };
    return { ubo, vertex: declared, fragment: declared };
  }

  override bindForSubMesh(uniforms: UniformBuffer, scene: Scene, _engine: AbstractEngine): void {
    bindSnowfall(uniforms);
    uniforms.setTexture("snowPress", snowField.press ?? nothingPressed(scene));
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? SNOW_GROUND_WGSL : SNOW_GROUND_GLSL;
    if (shaderType === "vertex") return code.vertex;
    return shaderType === "fragment" ? code.fragment : null;
  }
}

/** Lets snow lie on a material. For the ground, call it after `wetSurface`. */
export function snowSurface(material: StandardMaterial, on: SnowedThing = "thing"): void {
  new SnowGroundPlugin(material, on);
}
