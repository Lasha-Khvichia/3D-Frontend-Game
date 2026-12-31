import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import type { ShadowQuality } from "../settings/gameSettings";
import { CelestialBodies, type BodyShares } from "./CelestialBodies";
import type { CelestialGlow } from "./CelestialGlow";
import { SkyLight } from "./SkyLight";
import { SkyPlaces } from "./SkyPlaces";
import type { TimeOfDayLighting } from "./timeOfDayPalette";

/**
 * The sun and the moon: where they stand (`SkyPlaces`), the light they share
 * and its shadows (`SkyLight`), and their discs (`CelestialBodies`).
 *
 * Both orbit continuously and are never hidden. Below the horizon they keep
 * travelling under the platform, so the cycle reads as one unbroken orbit.
 * The sun's arc follows the date: high and long in summer, low and short in
 * winter. The moon runs on a 24 h 50 min lunar day against the sun's 24 h, so
 * it slips later every night and drifts through the whole cycle in 29.5 days.
 */
export class SunAndMoon extends SkyPlaces {
  private readonly light: SkyLight;
  private readonly bodies: CelestialBodies;
  /** Where the player is. The sky is drawn around them, not around the origin. */
  private focus: Vector3 | null = null;

  constructor(scene: Scene) {
    super();
    this.light = new SkyLight(scene);
    this.bodies = new CelestialBodies(scene);
  }

  /** The halos, dimmed by cloud. */
  get glow(): CelestialGlow {
    return this.bodies.glow;
  }

  /** Dims each body by the cloud in front of it (`CloudedBodies`). */
  setCloudCover(glow: BodyShares, seen: BodyShares): void {
    this.bodies.setCloudCover(glow, seen);
  }

  /** The starburst. Switched off with the rest of the sun effects. */
  setGlareVisible(visible: boolean): void {
    this.bodies.setGlareVisible(visible);
  }

  /** The sun disc, which the god rays use as their emitter. */
  get sunMesh(): CelestialBodies["sunMesh"] {
    return this.bodies.sunMesh;
  }

  setShadowQuality(quality: ShadowQuality): void {
    this.light.shadows.setQuality(quality);
  }

  /**
   * Keeps the sky centred on this point, held and never copied. Real bodies
   * are far enough away that walking changes nothing, so the sky is carried
   * along: hung from the origin, a kilometre's walk swung the sun across it.
   */
  setCentre(point: Vector3): void {
    this.focus = point;
  }

  /** The menu: leave out of the shadow map what cannot reach it. */
  skipUnseenShadows(on: boolean): void {
    this.light.shadows.filter.enabled = on;
  }

  /** For the loading frames: every caster into the map, so that its shader is built then. */
  drawEveryShadow(on: boolean): void {
    this.light.shadows.filter.everything = on;
  }

  /** Keeps the shadows round this point, held and never copied. */
  setShadowFocus(point: Vector3): void {
    this.light.shadows.setFocus(point);
  }

  /** Anything added here casts a shadow from the sun, and from the moon. */
  addShadowCaster(mesh: AbstractMesh): void {
    this.light.shadows.addCaster(mesh);
  }

  removeShadowCaster(mesh: AbstractMesh): void {
    this.light.shadows.removeCaster(mesh);
  }

  /** The one light of the sky, for what is drawn with a shader of its own. Read only. */
  get skyLight(): DirectionalLight {
    return this.light.light;
  }

  /** Lights the world from where `place` put them, in this step's colours; `moonlight` is the share the weather leaves. */
  shine(lighting: TimeOfDayLighting, moonlight: number): void {
    const moon = this.moonUp * moonlight;
    this.light.shine(lighting, this.towardSun, this.towardMoon, this.sunUp, moon);
    this.bodies.place(this.towardSun, this.towardMoon, this.focus);
  }
}
