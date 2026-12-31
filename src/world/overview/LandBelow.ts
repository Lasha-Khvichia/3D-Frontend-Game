import { Constants } from "@babylonjs/core/Engines/constants";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial";
import { Vector4 } from "@babylonjs/core/Maths/math.vector";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { Scene } from "@babylonjs/core/scene";
import { clamp01, lerp, smoothStep } from "../blend";
import { createDome } from "../sky/createDomeMaterial";
import { LAND_BELOW } from "../sky/seeThroughOrder";
import type { GridExtent } from "../terrain/gridExtent";
import type { WeatherState } from "../weather/weatherState";
import {
  bindWorldLight,
  createLandBelowPaint,
  handOver,
  LAND_SAMPLERS,
  LAND_UNIFORMS,
  type LandLights,
} from "./bindLandBelow";
import { LAND_BELOW_GLSL } from "./landBelowGlsl";
import { LAND_BELOW_WGSL } from "./landBelowWgsl";
import type { LandPicture } from "./paintLandPicture";

/** Metres of air under a flier at which the far land begins to show, and at which all of it does. */
const SHOWS_FROM = 110;
const SHOWS_ALL = 420;
/** How quickly it comes and goes, per second: past a mountain's edge the ground drops away at once. */
const COMES = 0.9;
const UNSEEN = 0.004;
/** Metres over the sea that fog fills, and that rain does. */
const FOG_FILLS = 280;
const RAIN_FILLS = 1400;
/** How far one sees with neither, metres, and how many less make the air as thick as it says. */
const CLEAR_VIEW = 2600;
const THICKENS_IN = 1200;
/** Rain this heavy is all that shortens the view. */
const ALL_RAIN = 0.3;
const DOME_RADIUS = 1200;

/**
 * The land under a flier, past where the world is built.
 *
 * Nothing of the world is kept past the render distance, and from a kilometre
 * up that is all of it. So the land is painted once as a picture with its
 * relief (`paintLandPicture`), and a dome round the eye draws it: each pixel
 * finds its own spot on the ground. On foot the dome is switched off and costs
 * nothing.
 */
export class LandBelow {
  readonly mesh: Mesh;
  private readonly material: ShaderMaterial;
  private readonly paint = createLandBelowPaint();
  private painted = false;
  /** 0 to 1: how much of the far land shows. */
  private shown = 0;

  constructor(
    private readonly scene: Scene,
    private readonly lights: LandLights,
  ) {
    ({ mesh: this.mesh, material: this.material } = createDome(scene, {
      name: "land-below",
      radius: DOME_RADIUS,
      fragment: { glsl: LAND_BELOW_GLSL, wgsl: LAND_BELOW_WGSL },
      uniforms: LAND_UNIFORMS,
      samplers: LAND_SAMPLERS,
      blended: true,
    }));
    this.mesh.alphaIndex = LAND_BELOW;
    // Over the real ground too, which it takes over from as the fog does: it knows its own distance.
    this.material.depthFunction = Constants.ALWAYS;
    this.material.disableDepthWrite = true;
    handOver(this.material, this.paint, scene);
    this.mesh.setEnabled(false);
    // As late as the frame allows: a zoomed view or a moved clock is in it, paused or not.
    scene.onBeforeRenderObservable.add(() => {
      if (this.mesh.isEnabled()) this.bindView();
    });
  }

  /** Whether the player is up where the picture is wanted, for whoever is painting it. */
  get isWanted(): boolean {
    return this.shown > 0;
  }

  /** Lays the painted land in, once it is ready. */
  show(picture: LandPicture, { originX, originZ }: GridExtent): void {
    const { scene, material } = this;
    const { colours, width, height, metresPerTexel } = picture;
    const { relief, reliefWidth, reliefHeight, reliefSpacing } = picture;
    const [plain, mipped] = [
      Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
      Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    ];
    material.setTexture(
      "landColours",
      RawTexture.CreateRGBATexture(colours, width, height, scene, true, false, mipped),
    );
    material.setTexture(
      "landRelief",
      RawTexture.CreateRGBATexture(relief, reliefWidth, reliefHeight, scene, false, false, plain),
    );
    const [across, deep] = [width * metresPerTexel, height * metresPerTexel];
    material.setVector4("landArea", new Vector4(originX, originZ, across, deep));
    material.setVector4(
      "landGrain",
      new Vector4(metresPerTexel, reliefSpacing, 1 / reliefWidth, 1 / reliefHeight),
    );
    this.paint.seen.w = picture.highest + 2;
    this.painted = true;
  }

  /** Every step. `clearance` is the metres of air under a broom, 0 on foot; `below` the weather on the ground. */
  update(seconds: number, clearance: number, below: Readonly<WeatherState>): void {
    const target = smoothStep(SHOWS_FROM, SHOWS_ALL, clearance);
    this.shown += (target - this.shown) * (1 - Math.exp(-COMES * seconds));
    if (target === 0 && this.shown < UNSEEN) this.shown = 0;
    this.mesh.setEnabled(this.shown > 0 && this.painted);
    const rainy = clamp01(below.precipitation / ALL_RAIN);
    const thick = clamp01((CLEAR_VIEW - below.visibility) / THICKENS_IN);
    this.paint.veil.x = lerp(FOG_FILLS, RAIN_FILLS, rainy);
    this.paint.veil.y = (3 * thick) / below.visibility;
  }

  /** Drawn while loading, showing nothing, or the first flight would build its shader. */
  drawForLoading(on: boolean): void {
    this.mesh.setEnabled(on);
  }

  private bindView(): void {
    const { scene, material, paint, lights } = this;
    const camera = scene.activeCameras?.[0] ?? scene.activeCamera;
    if (!camera) return;
    paint.seen.x = this.shown;
    paint.seen.y = scene.fogStart;
    paint.seen.z = (2 * Math.tan(camera.fov / 2)) / scene.getEngine().getRenderHeight();
    paint.veil.z = Math.max(1, scene.fogEnd - scene.fogStart);
    bindWorldLight(material, paint, lights, scene);
  }
}
