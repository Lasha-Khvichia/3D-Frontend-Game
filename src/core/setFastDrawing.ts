import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";

/**
 * On WebGPU, keeps the commands that draw a mesh and plays them again while
 * nothing about them changes, where Babylon would otherwise write them afresh
 * every frame. It is Babylon's "non-compatibility mode". The picture is the
 * same. WebGL has nothing like it, and ignores this.
 */
export function setFastDrawing(engine: AbstractEngine, on: boolean): void {
  if (engine.isWebGPU) engine.compatibilityMode = !on;
}
