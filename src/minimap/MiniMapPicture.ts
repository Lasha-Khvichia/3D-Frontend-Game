import "@babylonjs/core/Shaders/pass.fragment";
import "@babylonjs/core/ShadersWGSL/pass.fragment";
import "@babylonjs/core/Shaders/postprocess.vertex";
import "@babylonjs/core/ShadersWGSL/postprocess.vertex";
import type { Camera } from "@babylonjs/core/Cameras/camera";
import { EffectRenderer, EffectWrapper } from "@babylonjs/core/Materials/effectRenderer";
import { ShaderLanguage } from "@babylonjs/core/Materials/shaderLanguage";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { Viewport } from "@babylonjs/core/Maths/math.viewport";
import type { Scene } from "@babylonjs/core/scene";
import { miniMapCorner } from "./miniMapCorner";
import { ViewBoxFilter } from "./ViewBoxFilter";

/**
 * The mini-map's picture: drawn into its own texture 20 times a second and
 * laid into the bottom-left corner of every frame, in one draw. As a second
 * camera it redrew the scene, halo pass and all, every frame, for a picture
 * 220 pixels wide that barely changes between frames.
 */
export class MiniMapPicture {
  private target: RenderTargetTexture | null = null;
  private corner: Viewport | null = null;
  private readonly renderer: EffectRenderer;
  private readonly copy: EffectWrapper;
  private lastDrawn = -Infinity;
  private shown = true;
  /** Real milliseconds between redraws, whatever the screen's rate. */
  wait = 0;
  private readonly filter: ViewBoxFilter;
  /** Called whenever a new picture is ordered, to repaint what sits on top of it. */
  onRedraw: () => void = () => {};

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
  ) {
    const engine = scene.getEngine();
    this.filter = new ViewBoxFilter(camera);
    this.renderer = new EffectRenderer(engine);
    this.copy = new EffectWrapper({
      engine,
      name: "mini-map-copy",
      fragmentShader: "pass",
      useShaderStore: true,
      samplerNames: ["textureSampler"],
      shaderLanguage: engine.isWebGPU ? ShaderLanguage.WGSL : ShaderLanguage.GLSL,
    });
    this.copy.onApplyObservable.add(() =>
      this.copy.effect.setTexture("textureSampler", this.target),
    );
    this.rebuild();
    engine.onResizeObservable.add(() => this.rebuild());
    scene.onBeforeRenderObservable.add(() => this.orderRedraw());
    scene.onAfterRenderObservable.add(() => this.layIn());
  }

  /** Hidden while the fly camera or the 2D map is out: no picture drawn, nothing laid in. */
  setShown(shown: boolean): void {
    this.shown = shown;
  }

  /**
   * While on, every frame draws the whole world into the picture. The loading
   * screen does it, so that the pipelines for this small target are built then
   * and not when a house or a kind of tree first comes onto the map.
   */
  drawEverything(on: boolean): void {
    this.filter.everywhere = on;
  }

  private orderRedraw(): void {
    const now = performance.now();
    const due = this.shown && now - this.lastDrawn >= this.wait;
    if (!this.target || !(due || this.filter.everywhere)) return;
    this.lastDrawn = now;
    this.filter.update();
    this.target.resetRefreshCounter();
    if (this.shown) this.onRedraw();
  }

  private layIn(): void {
    if (!this.shown || !this.target || !this.corner || !this.copy.effect.isReady()) return;
    this.renderer.saveStates();
    this.renderer.setViewport(this.corner);
    this.renderer.applyEffectWrapper(this.copy);
    this.renderer.draw();
    this.renderer.setViewport();
    this.renderer.restoreStates();
  }

  /** A square target the size of the corner in real pixels, remade when that changes. */
  private rebuild(): void {
    const engine = this.scene.getEngine();
    this.corner = miniMapCorner(engine);
    const size = this.corner ? Math.round(this.corner.width * engine.getRenderWidth()) : 0;
    if (size <= 0 || this.target?.getRenderWidth() === size) return;
    if (this.target) {
      this.scene.customRenderTargets.splice(this.scene.customRenderTargets.indexOf(this.target), 1);
      this.target.dispose();
    }
    const target = new RenderTargetTexture("mini-map", { width: size, height: size }, this.scene);
    target.activeCamera = this.camera;
    target.getCustomRenderList = this.filter.meshesInView;
    target.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.scene.customRenderTargets.push(target);
    this.target = target;
    this.lastDrawn = -Infinity;
  }
}
