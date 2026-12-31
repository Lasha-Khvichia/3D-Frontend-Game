import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { Matrix } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

/** Metres added to every caster, for one that has moved since its place was last worked out. */
const MARGIN = 1;

/**
 * Which casters a sky shadow map draws.
 *
 * A render target culls nothing by itself: the map of the 48 m round the player
 * drew every house of the village and every rock at every spring. Leaving out
 * what lies beside the light's box changes no shadow at all.
 */
export class ShadowCasterFilter {
  private readonly chosen: AbstractMesh[] = [];
  /** The menu's Skip unseen shadows. */
  enabled = false;
  /** Lets everything through, for the loading frames, which build every caster's shader. */
  everything = false;

  /** Takes over what `shadows` draws. Called again for every generator built. */
  attachTo(shadows: ShadowGenerator): void {
    const map = shadows.getShadowMap();
    if (!map) return;
    map.getCustomRenderList = (layer, casters, count) => {
      if (this.everything || !casters || !this.enabled) return null;
      // Babylon works the light's box out just before it asks for this list.
      const box =
        shadows instanceof CascadedShadowGenerator
          ? shadows.getCascadeTransformMatrix(layer)
          : shadows.getTransformMatrix();
      if (!box) return null;
      this.chosen.length = 0;
      for (let i = 0; i < count; i += 1) {
        const mesh = casters[i];
        if (mesh && this.reaches(mesh, box)) this.chosen.push(mesh);
      }
      return this.chosen;
    };
  }

  private reaches(mesh: AbstractMesh, box: Matrix): boolean {
    // Many copies in one mesh: its bounds do not say where they all are.
    if (mesh.hasThinInstances) return true;
    const { centerWorld, radiusWorld } = mesh.getBoundingInfo().boundingSphere;
    const { x, y, z } = centerWorld;
    const m = box.m;
    const reach = radiusWorld + MARGIN;
    // Only the four sides: a caster nearer the light than the box still casts into it.
    const across = Math.abs(x * m[0]! + y * m[4]! + z * m[8]! + m[12]!);
    if (across > 1 + reach * Math.hypot(m[0]!, m[4]!, m[8]!)) return false;
    const up = Math.abs(x * m[1]! + y * m[5]! + z * m[9]! + m[13]!);
    return up <= 1 + reach * Math.hypot(m[1]!, m[5]!, m[9]!);
  }
}
