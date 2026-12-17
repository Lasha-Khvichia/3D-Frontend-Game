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
/** `drawn` before the first step: no house yet, and not "outside" either. */
const NOT_YET = -2;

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
 * **The light's `shadowEnabled` is never switched.** Switching it changes
 * the shader of every material the light reaches, and the browser compiled
 * the new pipelines one at a time, 86 to 270 ms each: walking through a door
 * froze the game for two to three seconds. Left on, they are all compiled
 * while the game loads.
 */
export class FireShadows {
  private readonly shadows: ShadowGenerator;
  private readonly map: RenderTargetTexture;
  /** The house whose map is drawn, -1 for the empty map outside. */
  private drawn = NOT_YET;

  /** `casters` holds each house's list, in the same order as the houses. */
  constructor(
    private readonly light: PointLight,
    private readonly casters: readonly (readonly AbstractMesh[])[],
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
    // Drawn once while the game loads, with the first house in it, so the
    // pipelines that draw walls, roof, door, shutters, hearth and player into
    // the map are compiled then too. No step runs until the player clicks, and
    // the light is out of sight until the first one.
    this.map.renderList = [...(casters[0] ?? [])];
    this.map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  }

  /** Whether the map is redrawn this frame: only inside a house. */
  get isOn(): boolean {
    return this.drawn >= 0;
  }

  /** `house` is the one the player stands in, or -1 outside every house. */
  update(house: number): void {
    const inside = house >= 0 && this.light.intensity > 0 ? house : -1;
    if (inside === this.drawn) return;
    this.drawn = inside;
    this.map.renderList = inside >= 0 ? [...(this.casters[inside] ?? [])] : [];
    this.map.refreshRate = inside >= 0 ? EVERY_FRAME : RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    // Outside, one last draw of the empty list clears the house's shadows away.
    this.map.resetRefreshCounter();
  }

  dispose(): void {
    this.shadows.dispose();
  }
}
