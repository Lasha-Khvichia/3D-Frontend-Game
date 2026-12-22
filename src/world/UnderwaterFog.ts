import type { Camera } from "@babylonjs/core/Cameras/camera";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import { createMurkShell } from "./createMurkShell";
import type { Terrain } from "./terrain/Terrain";
import type { Ground } from "./terrain/Ground";
import { SEA_LEVEL } from "./terrain/terrainConstants";
import { waterField } from "./water/waterField";
import { mistField } from "./weather/HeightMistPlugin";

/** Metres one can see under water, to where the murk is complete. */
const SIGHT = 14;
/** Metres to the shell that hides the sky in the sea: past where the murk is complete. */
const SHELL_RADIUS = 20;
/** The water's colour as a share of the air's haze: daylight turns green-blue, night stays dark. */
const TINT = [0.2, 0.45, 0.48] as const;
/** Each metre further down takes this much of the light away... */
const DIMMING_PER_METRE = 0.05;
/** ...down to this share of it at most. */
const DARKEST = 0.4;

/** Whether a point is under the water there, waves and all. */
export function isUnderWater(ground: Ground, at: Vector3): boolean {
  return ground.waterDepthAt(at.x, at.z) > 0 && at.y < ground.waterSurfaceAt(at.x, at.z);
}

/**
 * Makes the view murky while the eye is under water, and clear again the
 * moment it comes out.
 *
 * Only the fog's numbers change: where it starts, where it ends and its
 * colour, with the ground mist thinned to nothing. A shader is given those
 * numbers, never built from them, so going in and out of the water compiles
 * nothing and cannot stall a frame. Changing the fog's mode, or switching fog
 * on and off, would rebuild every material in the game.
 *
 * The numbers are swapped in for the view's own draw and put back after it.
 * Nothing that sets the air's fog — the weather, the render distance, the
 * time of day — ever sees them, and the mini-map, drawn before the view,
 * keeps the air's. In the sea a shell of murk stands round the eye for that
 * draw too, because the sky takes no fog; a river is too shallow to need it.
 */
export class UnderwaterFog {
  private swapped = false;
  private readonly airColour = new Color3();
  private airStart = 0;
  private airEnd = 0;
  private airMist = 0;
  private readonly shell: Mesh;

  constructor(
    private readonly scene: Scene,
    private readonly ground: Ground,
    private readonly terrain: Terrain,
  ) {
    this.shell = createMurkShell(scene, SHELL_RADIUS, terrain.seaFloorMaterial);
    scene.onBeforeCameraRenderObservable.add((camera) => this.dive(camera));
    scene.onAfterCameraRenderObservable.add(() => this.surface());
  }

  private dive(camera: Camera): void {
    const scene = this.scene;
    if (camera !== (scene.activeCameras?.[0] ?? scene.activeCamera)) return;
    const { x, y, z } = camera.globalPosition;
    if (!isUnderWater(this.ground, camera.globalPosition)) return;
    const waterline = this.ground.waterSurfaceAt(x, z);

    this.airStart = scene.fogStart;
    this.airEnd = scene.fogEnd;
    this.airColour.copyFrom(scene.fogColor);
    this.airMist = mistField.density;
    this.swapped = true;

    const light = Math.max(DARKEST, 1 - (waterline - y) * DIMMING_PER_METRE);
    const air = this.airColour;
    scene.fogStart = 0;
    scene.fogEnd = SIGHT;
    scene.fogColor.set(air.r * TINT[0] * light, air.g * TINT[1] * light, air.b * TINT[2] * light);
    mistField.density = 0;
    waterField.fromBelow = true;
    // The still level tells a river from the sea: a wave stands over it too.
    if (this.terrain.waterSurfaceAt(x, z) > SEA_LEVEL) return;
    this.shell.position.set(x, y, z);
    this.shell.setEnabled(true);
  }

  private surface(): void {
    if (!this.swapped) return;
    this.swapped = false;
    this.shell.setEnabled(false);
    const scene = this.scene;
    scene.fogStart = this.airStart;
    scene.fogEnd = this.airEnd;
    scene.fogColor.copyFrom(this.airColour);
    mistField.density = this.airMist;
    waterField.fromBelow = false;
  }
}
