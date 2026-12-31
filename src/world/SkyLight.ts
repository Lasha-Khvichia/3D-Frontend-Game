import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { smoothStep } from "./blend";
import { HORIZON_FADE_START } from "./SkyPlaces";
import { SkyShadows } from "./SkyShadows";
import type { TimeOfDayLighting } from "./timeOfDayPalette";

/** Multiplies the palette intensity to get the sun's directional strength. */
const SUN_SHARE = 1.1;
const MOON_LIGHT_MAX = 0.42;
const MOON_LIGHT_COLOUR = new Color3(0.55, 0.65, 0.95);
/** Height of the sun, under the horizon, at which the moon has its whole strength: about the end of twilight. */
const MOON_WHOLE_AT = -0.15;

/**
 * The one directional light of the sky, and its shadows: the sun's until the
 * last of it is gone, then the moon's until the sun is back.
 *
 * It changes hands only when its strength is 0, so nobody sees it turn. Two
 * lights taking turns looked the same and cost more: every pixel worked out
 * both, and switching their shadows over rebuilt every shader in the world.
 */
export class SkyLight {
  /** Read only, but for its shadows: `shine` writes it. */
  readonly light: DirectionalLight;
  readonly shadows: SkyShadows;

  constructor(scene: Scene) {
    this.light = new DirectionalLight("sky-light", new Vector3(0, -1, 0), scene);
    this.light.specular = Color3.Black();
    this.shadows = new SkyShadows(this.light);
  }

  /** Lights the world from where the bodies stand; `sunUp` and `moonUp` are how much of each is up and gets through. */
  shine(
    lighting: TimeOfDayLighting,
    towardSun: Vector3,
    towardMoon: Vector3,
    sunUp: number,
    moonUp: number,
  ): void {
    const { light } = this;
    const byDay = sunUp > 0;
    // A directional light points the way light travels, which is from the body
    // toward the world. That is the opposite of where the body sits.
    light.direction.copyFrom(byDay ? towardSun : towardMoon).scaleInPlace(-1);
    light.diffuse.copyFrom(byDay ? lighting.lightColor : MOON_LIGHT_COLOUR);
    // Moonlight is real but invisible until the last of the daylight has gone.
    const night = 1 - smoothStep(MOON_WHOLE_AT, HORIZON_FADE_START, towardSun.y);
    light.intensity = byDay
      ? lighting.lightIntensity * SUN_SHARE * sunUp
      : MOON_LIGHT_MAX * moonUp * night;
    this.shadows.update(byDay, light.intensity > 0);
  }
}
