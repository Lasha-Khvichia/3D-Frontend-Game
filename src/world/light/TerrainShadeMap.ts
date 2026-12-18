import type { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture";
import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { Scene } from "@babylonjs/core/scene";
import { coarseSize } from "../terrain/coarseGround";
import type { HeightGrid } from "../terrain/HeightGrid";
import { createShadeTexture, packShade, sampleShadeHeights, shadeLightAt } from "./shadeHeights";
import {
  cropShade,
  SHADE_CELL,
  SHADE_WINDOW,
  sweepShade,
  type ShadeHeights,
  type ShadeWindow,
} from "./terrainShade";
import type { ShadeReply, ShadeRequest } from "./terrainShade.worker";
import { SHADE_LOWEST, terrainShadeField } from "./terrainShadeField";

/** How far the light must turn before the shade is worked out again: half a degree. */
const TURNED = Math.cos((0.5 * Math.PI) / 180);
/** A light this low or lower is below the horizon: it lights nothing to shade. */
const BELOW = 0.02;
/**
 * Cells the player may walk from the window's middle before it is moved:
 * 256 m, which still leaves 1,280 m of shade ahead, past the farthest fog.
 */
const WALKED = 32;

/**
 * Mountains shading the valleys: the shade of the whole world's terrain for
 * whichever of the sun and moon is lighting it, worked out in a worker and
 * laid out as a map every standard material reads (`TerrainShadePlugin`).
 * Worked out again whenever the light has turned half a degree — about every
 * two real seconds while the sun moves — and nothing is drawn to make it.
 *
 * The map is a window `SHADE_WINDOW` cells a side round the player, moved
 * when they have walked `WALKED` cells from its middle. Today's island fits
 * in one window, which therefore never moves. Nothing is shaded until the
 * grid's coarse ground has arrived, which on a bigger world is grown while
 * the rest of the world is built.
 */
export class TerrainShadeMap {
  /** The heights the shade is worked out on, once the coarse ground has arrived. */
  private grid: ShadeHeights | null = null;
  private readonly columns: number;
  private readonly rows: number;
  private readonly originX: number;
  private readonly originZ: number;
  private readonly size: number;
  private readonly texture: RawTexture;
  private readonly bytes: Uint8Array;
  private shade: Float32Array;
  private readonly asked = { x: 0, y: -1, z: 0 };
  private askedWindow: ShadeWindow | null = null;
  private readonly worker: Worker | null = null;
  private busy = false;
  private ready = false;

  constructor(scene: Scene, heights: HeightGrid) {
    ({ columns: this.columns, rows: this.rows } = coarseSize(heights.extent));
    this.originX = heights.extent.originX;
    this.originZ = heights.extent.originZ;
    const size = Math.min(SHADE_WINDOW, this.columns, this.rows);
    this.size = size;
    this.shade = new Float32Array(size * size).fill(SHADE_LOWEST);
    this.bytes = new Uint8Array(size * size * 4);
    this.texture = createShadeTexture(scene, this.bytes, size);
    terrainShadeField.size = size;
    if (typeof Worker !== "undefined") {
      this.worker = new Worker(new URL("./terrainShade.worker.ts", import.meta.url), {
        type: "module",
      });
      this.worker.onmessage = (event: MessageEvent<ShadeReply>) => this.receive(event.data);
    }
    void heights.coarse.then((coarse) => {
      this.grid = sampleShadeHeights(coarse);
      this.worker?.postMessage({ kind: "heights", grid: this.grid } satisfies ShadeRequest);
    });
  }

  /** Every step, toward the light the world is lit by now, for a player standing at `eye`. */
  update(toward: Vector3, eye: { readonly x: number; readonly z: number }): void {
    const up = toward.y >= BELOW;
    terrainShadeField.strength = up && this.ready ? 1 : 0;
    if (!up || this.busy || !this.grid) return;
    const window = this.windowAround(eye.x, eye.z);
    const { x, y, z } = this.asked;
    const turned = toward.x * x + toward.y * y + toward.z * z <= TURNED;
    if (!turned && !this.walkedOut(window)) return;
    this.asked.x = toward.x;
    this.asked.y = toward.y;
    this.asked.z = toward.z;
    this.askedWindow = window;
    const request: ShadeRequest = { kind: "light", toward: [toward.x, toward.y, toward.z], window };
    if (this.worker) {
      this.busy = true;
      this.worker.postMessage(request);
      return;
    }
    const grid = this.grid;
    const whole = new Float32Array(grid.heights.length);
    sweepShade(grid, request.toward, whole);
    const shade = new Float32Array(this.size * this.size);
    cropShade(grid, whole, window, shade);
    this.receive({ toward: request.toward, window, shade });
  }

  /** How much of the light reaches a point, 0 in a mountain's shadow to 1, as the shader has it. */
  lightAt(x: number, z: number, y: number): number {
    if (terrainShadeField.strength <= 0) return 1;
    return shadeLightAt(this.shade, this.size, x, z, y);
  }

  dispose(): void {
    this.worker?.terminate();
    this.texture.dispose();
  }

  /** The window with its middle nearest the player, kept inside the world. */
  private windowAround(x: number, z: number): ShadeWindow {
    const half = (this.size - 1) / 2;
    const place = (along: number, origin: number, cells: number): number =>
      Math.min(cells - this.size, Math.max(0, Math.round((along - origin) / SHADE_CELL - half)));
    return {
      column: place(x, this.originX, this.columns),
      row: place(z, this.originZ, this.rows),
      size: this.size,
    };
  }

  private walkedOut(window: ShadeWindow): boolean {
    const last = this.askedWindow;
    if (!last) return true;
    return (
      Math.max(Math.abs(window.column - last.column), Math.abs(window.row - last.row)) >= WALKED
    );
  }

  private receive(reply: ShadeReply): void {
    this.busy = false;
    this.ready = true;
    this.shade = reply.shade;
    packShade(reply.shade, this.bytes);
    this.texture.update(this.bytes);
    terrainShadeField.originX = this.originX + reply.window.column * SHADE_CELL;
    terrainShadeField.originZ = this.originZ + reply.window.row * SHADE_CELL;
    terrainShadeField.map = this.texture;
    // Asked only for a light above the horizon; on at once, even while paused.
    terrainShadeField.strength = 1;
  }
}
