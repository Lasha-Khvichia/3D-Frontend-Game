import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { CascadedShadowGenerator } from "@babylonjs/core/Lights/Shadows/cascadedShadowGenerator";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { ShadowQuality } from "../settings/gameSettings";
import { buildSkyShadows } from "./shadows/buildSkyShadows";
import { followWithFarShadows } from "./shadows/farSunShadows";
import { CAMERA_DISTANCE } from "./shadows/nearSunShadows";
import { ShadowCasterFilter } from "./shadows/ShadowCasterFilter";

/** Babylon's darkness counts the light let through. The sky fills the sun's shadows in, and nothing fills the moon's. */
const LET_THROUGH = { sun: 0.58, moon: 0 } as const;
const EVERY_FRAME = 1;

/**
 * Shadows cast by the sky's one light, which is the sun by day and the moon by
 * night (`SkyLight`): one fixed box round the player on Low and High
 * (`nearSunShadows.ts`), cascades out to 150 m on Far (`farSunShadows.ts`).
 * Changing the level builds the other kind and hands it every caster.
 *
 * A moon shadow is black: nothing but the night sky's glow lights what the
 * moon cannot reach, so a room under a roof stays dark. The sun's are filled
 * in by the day sky.
 *
 * **Only the setting switches the light's `shadowEnabled`, never the hour.**
 * Switching it builds a new shader for every material the light reaches. When
 * the sun and the moon each had a light and took turns, the first nightfall
 * stopped the picture for four seconds on WebGPU.
 */
export class SkyShadows {
  private shadows: ShadowGenerator;
  private quality: ShadowQuality = "high";
  private focus: Vector3 | null = null;
  private byDay = true;
  private lit = true;
  /** Which of the casters are worth drawing. */
  readonly filter = new ShadowCasterFilter();

  constructor(private readonly light: DirectionalLight) {
    this.shadows = buildSkyShadows(light, "high");
    this.filter.attachTo(this.shadows);
  }

  /** "off" removes the whole shadow pass; the others trade sharpness and reach for cost. */
  setQuality(quality: ShadowQuality): void {
    const was = this.quality;
    this.quality = quality;
    this.light.shadowEnabled = quality !== "off";
    if (quality === "off" || quality === was) return;
    const casters = [...(this.shadows.getShadowMap()?.renderList ?? [])];
    this.shadows.dispose();
    this.shadows = buildSkyShadows(this.light, quality);
    this.filter.attachTo(this.shadows);
    for (const mesh of casters) this.shadows.addShadowCaster(mesh, false);
    // The menu changes this while paused, when no step would.
    this.update(this.byDay, this.lit);
  }

  addCaster(mesh: AbstractMesh): void {
    this.shadows.addShadowCaster(mesh);
  }

  removeCaster(mesh: AbstractMesh): void {
    this.shadows.removeShadowCaster(mesh);
  }

  /**
   * The point the shadows follow. Holds the reference, so a moving player keeps
   * the shadows round itself with nothing to plumb.
   */
  setFocus(point: Vector3): void {
    this.focus = point;
  }

  /**
   * Called every step with whether the light is the sun's, and whether it
   * lights anything now. A map is a whole extra render of every caster, so
   * none is drawn on a night with no moon; the shader goes on reading the last.
   */
  update(byDay: boolean, lit: boolean): void {
    this.byDay = byDay;
    this.lit = lit;
    this.shadows.setDarkness(byDay ? LET_THROUGH.sun : LET_THROUGH.moon);
    const map = this.shadows.getShadowMap();
    const rate = lit ? EVERY_FRAME : RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    if (map && map.refreshRate !== rate) map.refreshRate = rate;
    if (!lit || !this.focus) return;
    if (this.shadows instanceof CascadedShadowGenerator)
      return followWithFarShadows(this.shadows, this.focus);
    // Park the camera toward the body from the focus. Without this it sits at
    // the origin and the player drifts in and out of its depth range as they walk.
    const { light } = this;
    light.position.copyFrom(light.direction).scaleInPlace(-CAMERA_DISTANCE).addInPlace(this.focus);
  }

  dispose(): void {
    this.shadows.dispose();
  }
}
