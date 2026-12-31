import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { GRASS_TINT_GLSL, GRASS_TINT_WGSL } from "./grassTintCode";

/** The least share of its reach a patch can be drawn to: a blade divides by it. */
const LEAST_SHOWN = 1e-3;

/** The menu's Thinner grass: the share of blades left out, and how much wider the others are. */
const THINNED = { gone: 0.45, wider: 1.4 } as const;

/**
 * Where the player stands, which every blade measures itself from, and the
 * share of its reach a patch is drawn to. Written by `Meadow` each step.
 */
export const grassEye = { at: new Vector3(), shown: 1, thinner: false };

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
    const ubo = [
      { name: "bladeEye", size: 4, type: "vec4" },
      { name: "bladeThin", size: 2, type: "vec2" },
    ];
    const vertex = "uniform vec4 bladeEye;\nuniform vec2 bladeThin;";
    return language === ShaderLanguage.WGSL ? { ubo } : { ubo, vertex };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    const { at, shown, thinner } = grassEye;
    const reach = this.reach * Math.max(LEAST_SHOWN, shown);
    uniformBuffer.updateFloat4("bladeEye", at.x, at.y, at.z, reach);
    const { gone, wider } = THINNED;
    uniformBuffer.updateFloat2("bladeThin", thinner ? gone : 0, thinner ? wider : 1);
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
