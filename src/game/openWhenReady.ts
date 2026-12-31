import type { Scene } from "@babylonjs/core/scene";
import type { World } from "./buildWorld";
import { enterStage, finishLoading, showProgress, VIEW_SHARES } from "./loadingStages";
import { presentWorld } from "./presentWorld";
import { stepWorld } from "./stepWorld";

/** The longest the loading screen waits for any one thing before letting the player in anyway. */
const WAIT_CAP_MS = 20_000;

/**
 * Holds the loading screen until the first minutes of play need nothing more:
 * the ground's textures, the forests' trees, the models, the clouds and the sea bed have arrived,
 * every material is compiled, and the view has been drawn every way play can
 * first draw it. Then the screen goes and the pause menu is there.
 *
 * Before, all of it happened after the menu was already up: the page froze
 * for two seconds while the graphics card built its shaders, a Resume clicked
 * then did nothing until it was over, and the first step built more.
 *
 * The graphics card building shaders holds up the whole page's drawing, the
 * loading screen's included, for a second or two. Nothing on the page can
 * avoid that; the stage says what is happening.
 */
export async function openWhenReady(
  world: World,
  scene: Scene,
  startDrawing: () => void,
): Promise<void> {
  await enterStage("arrivals");
  const { terrain, barrels, bed, cropPlants, sky, waves, woodcutter, forest } = world;
  const models = [barrels.ready, bed.ready, cropPlants.ready, woodcutter.ready];
  const arrivals = [
    ...[terrain.groundDetail.ready, forest.ready, ...models],
    ...[sky.cloudsReady, waves.ready],
  ];
  const what = "the ground's textures, the trees, the models, the clouds and the sea bed";
  await capped(what, Promise.all(arrivals));
  // Only now the first frame. Drawn before they arrived, the ground was drawn
  // plain and then again with its textures, and the graphics card built the
  // shaders for both.
  await enterStage("view");
  startDrawing();
  await capped("every material compiled", scene.whenReadyAsync());
  showProgress(VIEW_SHARES.compiled);
  await drawEveryWay(world, scene);
  // The first step of play, taken here: until it, every tool lies at the eye and no snow stands on
  // the ground, and the menu showed both. What it draws anew is built behind the loading screen too.
  stepWorld(world, 1 / 60);
  presentWorld(world, 1);
  showProgress(VIEW_SHARES.drawn);
  await capped("the graphics card to finish", graphicsCardFinished(scene));
  finishLoading();
}

/**
 * Draws the view four ways round, with the sun's shafts on and, where the
 * settings allow them, off. On WebGPU a material needs a pipeline for every
 * target it is drawn into, built the first time it is: the eyes draw into the
 * shafts' texture while the sun is near the view and straight to the screen
 * otherwise. The game opened with the shafts on, the first step took them
 * off, and the first Resume built 13 pipelines at once. One drawn frame for
 * each way, behind the loading screen, builds them instead.
 */
async function drawEveryWay(world: World, scene: Scene): Promise<void> {
  const { godRays, bed, miniMap, fires, fireShadows, landBelow, villagers, forest } = world;
  const { sunAndMoon } = world.dayNight;
  const camera = world.player.controller.camera;
  const facing = camera.rotation.y;
  const shafts = godRays.isEnabled ? [true, false] : [false];
  const { compiled, drawn } = VIEW_SHARES;
  // Behind walls, so never in view here; drawn all the same, or the first look at it stutters.
  bed.mesh.alwaysSelectAsActiveMesh = true;
  // Everybody, in all they have, and not only as they are dressed at this hour.
  villagers.drawForLoading(true);
  // The forests may be out of sight from here.
  forest.drawForLoading(true);
  // The two other pictures drawn from the world, each with pipelines of its own.
  miniMap.drawEverything(true);
  sunAndMoon.drawEveryShadow(true);
  landBelow.drawForLoading(true);
  fireShadows.drawForLoading();
  for (let quarter = 0; quarter < 4; quarter += 1) {
    camera.rotation.y = facing + (quarter * Math.PI) / 2;
    for (const on of shafts) {
      godRays.attach(on);
      await drawnFrame(scene);
    }
    showProgress(compiled + ((drawn - compiled) * (quarter + 1)) / 4);
  }
  bed.mesh.alwaysSelectAsActiveMesh = false;
  villagers.drawForLoading(false);
  forest.drawForLoading(false);
  miniMap.drawEverything(false);
  sunAndMoon.drawEveryShadow(false);
  landBelow.drawForLoading(false);
  fireShadows.update(fires.houseInside);
  camera.rotation.y = facing;
  godRays.update(sunAndMoon.sunDirection);
}

function drawnFrame(scene: Scene): Promise<void> {
  return new Promise((resolve) => scene.onAfterRenderObservable.addOnce(() => resolve()));
}

/**
 * Settles once the graphics card has finished everything drawn so far,
 * shaders built included. A drawn frame does not wait for that: the screen
 * went at once and the page froze for 2.3 s just after, while the card caught
 * up. Reading one pixel back has to wait for it, so that is the signal.
 */
function graphicsCardFinished(scene: Scene): Promise<unknown> {
  return new Promise((resolve, reject) => {
    scene.onAfterRenderObservable.addOnce(() => {
      scene.getEngine().readPixels(0, 0, 1, 1).then(resolve, reject);
    });
  });
}

/**
 * Waits for `work`, but never longer than the cap, and never forever on a
 * failure: a loading screen that cannot end is worse than a world with a
 * texture missing. Says in the console what it went on without.
 */
async function capped(what: string, work: Promise<unknown>): Promise<void> {
  let timer = 0;
  const late = new Promise<"late">((resolve) => {
    timer = window.setTimeout(() => resolve("late"), WAIT_CAP_MS);
  });
  const settled = work.then(
    () => "done" as const,
    (error: unknown) => {
      console.warn(`Loading went on without ${what}: it failed.`, error);
      return "done" as const;
    },
  );
  const outcome = await Promise.race([settled, late]);
  window.clearTimeout(timer);
  if (outcome === "late") {
    console.warn(`Loading went on without ${what}: not ready after ${WAIT_CAP_MS / 1000} s.`);
  }
}
