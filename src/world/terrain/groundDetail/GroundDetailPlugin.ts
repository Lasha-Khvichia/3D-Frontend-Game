import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import type { MaterialDefines } from "@babylonjs/core/Materials/materialDefines";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import type { UniformBuffer } from "@babylonjs/core/Materials/uniformBuffer";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import type { GroundDetail } from "./GroundDetail";
import { GROUND_DETAIL_GLSL } from "./groundDetailGlsl";
import { GROUND_DETAIL_WGSL } from "./groundDetailWgsl";
import { SURFACE_KIND } from "./terrainSurface";

/**
 * The scans laid over the ground's painted colour, in both shader languages.
 *
 * Attached by hand, to the ground alone, like the wet ground. It runs before
 * the wet, frost and snow plugins (priority 140), so rain darkens the
 * texture and snow covers it. Only a mesh that carries the four shares
 * (`SURFACE_KIND`) gets it; any other mesh on the material stays plain.
 */
class GroundDetailPlugin extends MaterialPluginBase {
  constructor(
    material: StandardMaterial,
    private readonly detail: GroundDetail,
  ) {
    super(material, "GroundDetail", 140, { GROUNDDETAIL: false, GROUNDRELIEF: false });
    this._enable(true);
  }

  override getClassName(): string {
    return "GroundDetailPlugin";
  }

  override isCompatible(language: ShaderLanguage): boolean {
    return language === ShaderLanguage.GLSL || language === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh): void {
    const surfaced = mesh.isVerticesDataPresent(SURFACE_KIND);
    defines["GROUNDDETAIL"] = surfaced && this.detail.drawsColour;
    defines["GROUNDRELIEF"] = surfaced && this.detail.drawsRelief;
  }

  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh): void {
    if (this.detail.drawsColour && mesh.isVerticesDataPresent(SURFACE_KIND)) {
      attributes.push(SURFACE_KIND);
    }
  }

  override getSamplers(samplers: string[]): void {
    samplers.push("groundColours", "groundReliefs");
  }

  // Bound whenever they exist, even where this mesh's shader no longer reads
  // them: the shader it is still drawn with while the new one compiles may.
  override bindForSubMesh(
    uniformBuffer: UniformBuffer,
    _scene: Scene,
    _engine: AbstractEngine,
  ): void {
    const { colours, reliefs } = this.detail;
    if (colours) uniformBuffer.setTexture("groundColours", colours);
    if (reliefs) uniformBuffer.setTexture("groundReliefs", reliefs);
  }

  override getCustomCode(
    shaderType: string,
    language?: ShaderLanguage,
  ): Record<string, string> | null {
    const code = language === ShaderLanguage.WGSL ? GROUND_DETAIL_WGSL : GROUND_DETAIL_GLSL;
    if (shaderType === "vertex") return code.vertex;
    if (shaderType === "fragment") return code.fragment;
    return null;
  }
}

/**
 * Gives the ground's material the scans. Returns what to call when the
 * textures or the quality change, so the shader is rebuilt to match.
 */
export function attachGroundDetail(material: StandardMaterial, detail: GroundDetail): () => void {
  const plugin = new GroundDetailPlugin(material, detail);
  return () => plugin.markAllDefinesAsDirty();
}
