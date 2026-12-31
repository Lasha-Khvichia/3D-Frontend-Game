import type { World } from "./buildWorld";

/**
 * Once per drawn frame, after the steps: what the player watches move
 * smoothly, placed `progress` of the way between the last two steps. For
 * presentation only; anything the game decides belongs in `stepWorld`.
 */
export function presentWorld(world: World, progress: number): void {
  world.player.present(progress);
  // After the camera has turned, so the waist can be turned back level.
  world.carrying.present(progress, world.player.controller.flight.lean);
  world.airStreaks.present(progress, world.player.controller.camera.position);
  // The trees in view, once the eye is where this frame has it.
  world.forest.present();
  // At the same moment as the eye, or the sea shakes under it.
  world.waves.present(progress, world.player.controller.camera.position);
  world.ripples.present();
  world.snow.thrown.present(progress);
  world.villagers.present(progress);
}
