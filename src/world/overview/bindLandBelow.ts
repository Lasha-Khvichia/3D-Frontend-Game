import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3, Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { noShadeTexture, terrainShadeField } from "../light/terrainShadeField";
import { cloudShadowField, noCloudTexture, noCloudVolume } from "../sky/cloudShadowField";
import type { TimeOfDayLighting } from "../timeOfDayPalette";
import { snowField } from "../weather/snow/snowField";
import { luminance } from "../weather/weatherSky";

export const LAND_UNIFORMS = [
  "landArea",
  "landGrain",
  "landSeen",
  "landVeil",
  "veilColour",
  "horizonColour",
  "zenithColour",
  "lightToward",
  "lightColour",
  "skyFill",
  "groundFill",
  "cloudShadowState",
  "cloudShadowToward",
  "terrainShadeInfo",
  "snowLook",
  "snowRanges",
  "snowDeep",
  "iceDeep",
  "seaIce",
];
export const LAND_SAMPLERS = [
  "landColours",
  "landRelief",
  "cloudWeatherMap",
  "cloudShapeMap",
  "terrainShadeMap",
];

/** The two lights the ground is lit by, and the colours of the sky it fades into. */
export type LandLights = {
  readonly sky: DirectionalLight;
  readonly fill: HemisphericLight;
  readonly palette: Readonly<TimeOfDayLighting>;
};
/** Fog is white from above, and this much brighter than the horizon it takes its light from. */
const FOG_GLOWS = 1.25;

/**
 * What the picture of the land is drawn with this frame. A shader material
 * keeps the very objects it is given, so each is handed over once
 * (`handOver`) and written in place after that.
 */
export type LandBelowPaint = {
  /** How much of it shows, where the fog starts, radians a pixel, the highest ground. */
  readonly seen: Vector4;
  /** The top of the fog or the rain, how thick it is, and the metres the haze takes to close. */
  readonly veil: Vector4;
  readonly veilColour: Color3;
  readonly horizon: Color3;
  readonly zenith: Color3;
  readonly toward: Vector3;
  readonly light: Color3;
  readonly skyFill: Color3;
  readonly groundFill: Color3;
  readonly cloud: Vector4;
  readonly cloudToward: Vector4;
  readonly shade: Vector4;
  readonly snow: Vector4;
  readonly seaIce: Vector4;
};

export function createLandBelowPaint(): LandBelowPaint {
  return {
    seen: new Vector4(),
    veil: new Vector4(0, 0, 1, 0),
    veilColour: new Color3(),
    horizon: new Color3(),
    zenith: new Color3(),
    toward: new Vector3(0, 1, 0),
    light: new Color3(),
    skyFill: new Color3(),
    groundFill: new Color3(),
    cloud: new Vector4(),
    cloudToward: new Vector4(),
    shade: new Vector4(),
    snow: new Vector4(),
    seaIce: new Vector4(),
  };
}

export function handOver(material: ShaderMaterial, paint: LandBelowPaint, scene: Scene): void {
  material.setVector4("landSeen", paint.seen);
  material.setVector4("landVeil", paint.veil);
  material.setColor3("veilColour", paint.veilColour);
  material.setColor3("horizonColour", paint.horizon);
  material.setColor3("zenithColour", paint.zenith);
  material.setVector3("lightToward", paint.toward);
  material.setColor3("lightColour", paint.light);
  material.setColor3("skyFill", paint.skyFill);
  material.setColor3("groundFill", paint.groundFill);
  material.setVector4("cloudShadowState", paint.cloud);
  material.setVector4("cloudShadowToward", paint.cloudToward);
  material.setVector4("terrainShadeInfo", paint.shade);
  material.setVector4("snowLook", paint.snow);
  material.setVector4("seaIce", paint.seaIce);
  material.setVector4("landArea", new Vector4(0, 0, 1, 1));
  material.setVector4("landGrain", new Vector4(1, 1, 1, 1));
  material.setTexture("landColours", noShadeTexture(scene));
  material.setTexture("landRelief", noShadeTexture(scene));
}

/** Copies in what the ground's own materials read this frame: its light, its snow and ice, and what shades it. */
export function bindWorldLight(
  material: ShaderMaterial,
  paint: LandBelowPaint,
  { sky, fill, palette }: LandLights,
  scene: Scene,
): void {
  const { background, zenith } = palette;
  paint.horizon.set(background.r, background.g, background.b);
  paint.zenith.copyFrom(zenith);
  const glow = Math.min(1, luminance(background) * FOG_GLOWS);
  paint.veilColour.set(glow, glow * 1.01, glow * 1.03);
  sky.direction.scaleToRef(-1, paint.toward);
  sky.diffuse.scaleToRef(sky.intensity, paint.light);
  fill.diffuse.scaleToRef(fill.intensity, paint.skyFill);
  fill.groundColor.scaleToRef(fill.intensity, paint.groundFill);

  const clouds = cloudShadowField;
  paint.cloud.set(clouds.cover, clouds.driftX, clouds.driftZ, clouds.rise);
  const { toward } = clouds;
  paint.cloudToward.set(toward.x, toward.y, toward.z, clouds.strength);
  material.setTexture("cloudWeatherMap", clouds.weather ?? noCloudTexture(scene));
  material.setTexture("cloudShapeMap", clouds.shape ?? noCloudVolume(scene));

  const mountains = terrainShadeField;
  paint.shade.set(mountains.originX, mountains.originZ, mountains.size, mountains.strength);
  material.setTexture("terrainShadeMap", mountains.map ?? noShadeTexture(scene));

  const { cap, ranges, deep, ice, seaIce } = snowField;
  paint.snow.set(cap.line, cap.edge, cap.depth, 0);
  material.setArray4("snowRanges", ranges);
  material.setArray4("snowDeep", deep);
  material.setArray4("iceDeep", ice);
  paint.seaIce.set(...seaIce);
}
