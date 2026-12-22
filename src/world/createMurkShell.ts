import type { Material } from "@babylonjs/core/Materials/material";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import type { Scene } from "@babylonjs/core/scene";

/**
 * A ball round a diver's eye, `radius` metres out, seen from inside: where the
 * murk is complete, so all of it is drawn in the murk's own colour.
 *
 * The sky takes no fog. Without this its clouds showed through the
 * see-through surface from the sea bed, and a bright line of it showed at the
 * horizon, where the sea and its floor both stop at the far plane.
 *
 * It wears the sea floor's `material`: a shader already built, so the first
 * dive compiles nothing.
 */
export function createMurkShell(scene: Scene, radius: number, material: Material | null): Mesh {
  const shell = CreateSphere(
    "murk-shell",
    { diameter: radius * 2, segments: 8, sideOrientation: Mesh.BACKSIDE },
    scene,
  );
  shell.material = material;
  shell.isPickable = false;
  shell.checkCollisions = false;
  shell.setEnabled(false);
  return shell;
}
