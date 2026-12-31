import { WebGPUDrawContext } from "@babylonjs/core/Engines/WebGPU/webgpuDrawContext";
import type { Mesh } from "@babylonjs/core/Meshes/mesh";
import type { IParticleSystem } from "@babylonjs/core/Particles/IParticleSystem";
import type { Scene } from "@babylonjs/core/scene";

/*
 * Fast drawing (`setFastDrawing`) plays the commands that drew a mesh again. Babylon
 * writes them afresh when a texture, a uniform or the material changes, but it does
 * not notice two things: a buffer of instances put in another's place, and another
 * number of corners. The first plays a buffer that is gone, and WebGPU then throws the
 * whole frame away; the second goes on drawing the old number, with no error.
 * So both are done here, and nowhere else.
 */

/** Gives a mesh a new buffer of thin instances, for ever or in place of the one it has. */
export function setInstances(mesh: Mesh, kind: "matrix" | "color", data: Float32Array): void {
  mesh.thinInstanceSetBuffer(kind, data, kind === "matrix" ? 16 : 4, false);
  drawAfresh(mesh);
}

/** Draws only the first `corners` of a mesh's triangles, three to each. */
export function setDrawnCorners(mesh: Mesh, corners: number): void {
  const part = mesh.subMeshes[0]!;
  if (part.indexCount === corners) return;
  part.indexCount = corners;
  drawAfresh(mesh);
}

/**
 * Has every particle system written afresh each time it is drawn. Kept, smoke was
 * played into the sun rays' target with the commands made for the screen, and WebGPU
 * threw the frame away; now and then it also hung beside its chimney. There are two
 * dozen of them, so nothing is lost. The scene tells nobody of a new one, so they are
 * looked through before each frame.
 */
export function neverKeepParticles(scene: Scene): void {
  const engine = scene.getEngine();
  if (!engine.isWebGPU) return;
  const known = new WeakSet<IParticleSystem>();
  scene.onBeforeRenderObservable.add(() => {
    for (const system of scene.particleSystems) {
      if (known.has(system)) continue;
      known.add(system);
      system.onBeforeDrawParticlesObservable.add(() => {
        const context = engine._currentDrawContext;
        if (context instanceof WebGPUDrawContext) delete context.fastBundle;
      });
    }
  });
}

/** Forgets the kept commands of a mesh, in every picture it is drawn into. */
function drawAfresh(mesh: Mesh): void {
  for (const part of mesh.subMeshes ?? []) {
    for (const wrapper of part._drawWrappers) {
      const context = wrapper?.drawContext;
      if (!(context instanceof WebGPUDrawContext)) continue;
      delete context.fastBundle;
      // The number of corners is kept with the number of instances. Off, and
      // Babylon turns it on again at the next draw and writes both.
      context.useInstancing = false;
    }
  }
}
