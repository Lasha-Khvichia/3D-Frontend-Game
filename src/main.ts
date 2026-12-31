import "./styles/base.css";
import { GameRuntime } from "./core/GameRuntime";
import { bindSettings } from "./game/bindSettings";
import { buildWorld } from "./game/buildWorld";
import { enterStage } from "./game/loadingStages";
import { openWhenReady } from "./game/openWhenReady";
import { OnlinePlay } from "./online/OnlinePlay";
import { attachSave } from "./save/attachSave";
import { openSave } from "./save/openSave";
import { presentWorld } from "./game/presentWorld";
import { showOpeningWorld, stepWorld } from "./game/stepWorld";
import { createMainScene } from "./scenes/createMainScene";
import { publishStats } from "./ui/bridge";
import { mountOverlay } from "./ui/mountOverlay";
import { registerTerrainShade } from "./world/light/TerrainShadePlugin";
import { registerLampLight } from "./world/nightLights/LampLightPlugin";
import { registerCloudShadows } from "./world/sky/CloudShadowPlugin";
import { registerHeightMist } from "./world/weather/HeightMistPlugin";

const canvas = document.getElementById("render-canvas");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('index.html is missing <canvas id="render-canvas">');
}

const overlayRoot = document.getElementById("overlay-root");
if (!overlayRoot) {
  throw new Error('index.html is missing <div id="overlay-root">');
}

mountOverlay(overlayRoot);
// Read while the engine starts: the world is built from the saved clock.
const opening = openSave();
// The loading screen is in index.html, up since the first paint; it says each step.
await enterStage("engine");

// The overlay is already up, so a game that cannot get any graphics would sit
// on a pause menu that never answers. Say why instead; the error still goes
// to the console, and nothing below runs.
const runtime = await GameRuntime.create(canvas).catch((error: unknown) => {
  publishStats({ startFailure: error instanceof Error ? error.message : String(error) });
  throw error;
});
const scene = runtime.loadScene(createMainScene);

// Before any material exists: Babylon only gives a registered plugin to
// materials made after it, and every standard material gets cloud shadows.
registerCloudShadows();
registerTerrainShade();
registerLampLight();
registerHeightMist();

// Every system in the world, built and wired to each other (src/game/).
const opened = await opening;
const world = await buildWorld(scene, canvas, opened.game?.file.totalHours ?? null);

await enterStage("place");
const settings = bindSettings(world, runtime);

// Where the player left off, before the first frame is drawn (src/save/).
const save = attachSave(world, opened);
const online = new OnlinePlay(world, scene, save);

// After the settings, which carry the render distance.
await world.streaming.growAround(world.eye);
showOpeningWorld(world);

runtime.setSimulationStep((fixedDeltaSeconds) => {
  stepWorld(world, fixedDeltaSeconds);
  save.update(fixedDeltaSeconds);
  online.update(fixedDeltaSeconds);
});

// Every drawn frame, between the steps: the view glides and the mouse turns it.
runtime.setFrameUpdate((progress) => {
  presentWorld(world, progress);
  online.present(progress);
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    settings.dispose();
    world.boulders.dispose();
    world.terrain.dispose();
    world.terrainShade.dispose();
    world.fireShadows.dispose();
    world.miniMap.dispose();
    world.player.dispose();
    runtime.dispose();
  });
}

// Last, so a hot reload during loading still finds its clean-up above. The
// loading screen stays until everything has arrived and been drawn once, and
// the loop starts once everything the first frame shows has arrived.
await openWhenReady(world, scene, () => runtime.start());
