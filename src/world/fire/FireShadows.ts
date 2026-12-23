import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import type { PointLight } from "@babylonjs/core/Lights/pointLight";
import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";

/** Each of the six faces; a room is small, so this is a centimetre a texel at the far wall. */
const MAP_SIZE = 512;
/** Metres: nothing casts nearer the flame than this, and the firelight ends before the far one. */
const NEAREST = 0.05;
const FURTHEST = 9;
const DEPTH_BIAS = 0.002;
const NORMAL_BIAS = 0.02;
/** Inside: the map is redrawn every frame. */
const EVERY_FRAME = 1;
/** `drawn` while the player is outside every house. */
const OUTSIDE = -1;

/**
 * Shadows thrown by the firelight, only while the player is inside the house
 * whose fire holds it.
 *
 * A point light needs six shadow pictures, one each way. That is a price
 * worth paying for the room you stand in, where the fire is the only light
 * and your own shadow on the wall is plain to see, and nowhere else: from
 * outside the walls hide it all. So inside, the map draws only that house —
 * walls, roof, door, shutters, hearth — and the player, every frame. Outside
 * it is drawn once, empty, and left: no shadow anywhere, and no drawing.
 *
 * **The light's `shadowEnabled` is never switched, and the map's `renderList`
 * never changes.** Either one changes the shader of every material the light
 * reaches, and the browser builds the new ones one at a time, 86 to 270 ms
 * each. The list does it because Babylon takes the shadow out of the shader
 * when the list is empty: emptied outside, it gave the ground and the stones
 * two shaders each, and the first house stopped the picture for a second.
 * What is drawn goes through `getCustomRenderList` instead.
 */
export class FireShadows {
  private readonly shadows: ShadowGenerator;
  private readonly map: RenderTargetTexture;
  private drawn = OUTSIDE;
  /** What the map draws now: one house's casters, or nothing. */
  private casting: AbstractMesh[] = [];

  /** `casters` holds each house's list, in the same order as the houses. */
  constructor(
    private readonly light: PointLight,
    private readonly casters: readonly AbstractMesh[][],
  ) {
    light.shadowMinZ = NEAREST;
    light.shadowMaxZ = FURTHEST;
    // No camera, as for the sun: one keyed by the player's camera casts nothing in any other view.
    this.shadows = new ShadowGenerator(MAP_SIZE, light, false);
    // The only soft filter a cube map has; asking for PCF falls back to this anyway.
    this.shadows.usePoissonSampling = true;
    this.shadows.bias = DEPTH_BIAS;
    this.shadows.normalBias = NORMAL_BIAS;
    light.shadowEnabled = true;
    const map = this.shadows.getShadowMap();
    if (!map) throw new Error("The firelight's shadow generator made no map");
    this.map = map;
    map.renderList = [...new Set(casters.flat())];
    map.getCustomRenderList = () => this.casting;
    map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  }

  /** Whether the map is redrawn this frame: only inside a house. */
  get isOn(): boolean {
    return this.drawn >= 0;
  }

  /** `house` is the one the player stands in, or -1 outside every house. */
  update(house: number): void {
    this.draw(house >= 0 && this.light.intensity > 0 ? house : OUTSIDE);
  }

  /**
   * For the loading frames, wherever the player stands: draws the first house,
   * so that the pipelines for walls, roof, door, shutters, hearth and player
   * are built then and not at the first door. The next `update` ends it.
   */
  drawForLoading(): void {
    this.draw(0);
  }

  private draw(house: number): void {
    if (house === this.drawn) return;
    this.drawn = house;
    this.casting = this.casters[house] ?? [];
    // Outside, this draws the empty list once, which clears the house's shadows away.
    this.map.refreshRate =
      house === OUTSIDE ? RenderTargetTexture.REFRESHRATE_RENDER_ONCE : EVERY_FRAME;
  }

  dispose(): void {
    this.shadows.dispose();
  }
}
