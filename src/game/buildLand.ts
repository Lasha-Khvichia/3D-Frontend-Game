import type { Scene } from "@babylonjs/core/scene";
import { MiniMap } from "../minimap/MiniMap";
import { attachPlayer } from "../player/attachPlayer";
import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import { AirStreaks } from "../player/flight/AirStreaks";
import { BodyBroom } from "../player/flight/BodyBroom";
import { DayNightCycle } from "../world/DayNightCycle";
import { Meadow } from "../world/Meadow";
import { NearDetail } from "../world/NearDetail";
import { LandBelow } from "../world/overview/LandBelow";
import { SunGodRays } from "../world/SunGodRays";
import { TerrainShadeMap } from "../world/light/TerrainShadeMap";
import { Sky } from "../world/sky/Sky";
import type { HeightGrid } from "../world/terrain/HeightGrid";
import { Terrain } from "../world/terrain/Terrain";
import { terrainSoil } from "../world/terrain/terrainSoil";
import { WinterGround } from "../world/weather/snow/WinterGround";
import { UnderwaterFog } from "../world/UnderwaterFog";

export type Land = ReturnType<typeof buildLand>;

/**
 * The island, the player standing on it, and the sky and light over both:
 * what everything else in the world is placed into.
 */
export function buildLand(
  scene: Scene,
  canvas: HTMLCanvasElement,
  savedHours: number | null,
  grid: HeightGrid,
) {
  // The island first: everything after it stands on it.
  const terrain = new Terrain(scene, grid);
  // What the player walks on: the terrain, with ice to stand on and snow to wade through.
  const winterGround = new WinterGround(terrain);
  // Mountains shading the valleys, worked out in a worker as the sun moves.
  const terrainShade = new TerrainShadeMap(scene, terrain.grid);
  // The saved clock, if there is one: everything that is a function of the
  // hour — weather, snow, wet ground, sky — comes back with it.
  const dayNight = new DayNightCycle(scene, savedHours === null ? {} : { startHours: savedHours });
  const { sunAndMoon } = dayNight;
  const miniMap = new MiniMap(scene);
  const grass = new Meadow(scene, terrainSoil(terrain));
  const player = attachPlayer(scene, canvas, miniMap, winterGround);
  const { bean, camera } = player.controller;
  // Murky water round the eye once it is under. Hooked to the view's draw, so it needs no step.
  new UnderwaterFog(scene, winterGround, terrain);
  sunAndMoon.addShadowCaster(bean);
  sunAndMoon.setCentre(bean.position);
  // Moved every step by `aimShadows`: on the player, or the ground below a flier.
  const shadowFocus = bean.position.clone();
  sunAndMoon.setShadowFocus(shadowFocus);
  const bodyBroom = new BodyBroom(scene, bean, player.controller.flight);
  sunAndMoon.addShadowCaster(bodyBroom.mesh);
  const airStreaks = new AirStreaks(scene);
  sunAndMoon.glow.exclude(airStreaks.mesh);
  // Only what is registered flattens the grass. The ground never does.
  grass.addPusher(bean, PLAYER_HEIGHT / 2);
  const godRays = new SunGodRays(scene, camera, sunAndMoon.sunMesh);
  // A million triangles of grass, blocking nothing a sun shaft would miss.
  for (const mesh of grass.meshes) godRays.excludeFromOcclusion(mesh);
  godRays.excludeFromOcclusion(airStreaks.mesh);
  // A sheet of sea to the horizon would block the sun the moment it set into it.
  for (const mesh of terrain.waterMeshes) godRays.excludeFromOcclusion(mesh);
  for (const bridge of terrain.rivers.bridges) sunAndMoon.addShadowCaster(bridge);
  for (const rock of terrain.rivers.springs) sunAndMoon.addShadowCaster(rock);

  // The sky's colour, and the clouds, their weather and their shadows.
  const sky = new Sky(scene, dayNight);
  // Both domes would black out the sun in the shafts' occlusion pass.
  for (const mesh of sky.meshes) godRays.excludeFromOcclusion(mesh);

  // The far land under a flier, past where the world is built.
  const { ambientLight, palette } = dayNight.light;
  const landLights = { sky: sunAndMoon.skyLight, fill: ambientLight, palette };
  const landBelow = new LandBelow(scene, landLights);
  sunAndMoon.glow.exclude(landBelow.mesh);
  godRays.excludeFromOcclusion(landBelow.mesh);

  // Where the player is, which everything round them follows. Moved in place, never replaced.
  const eye = bean.position;
  return {
    terrain,
    terrainShade,
    winterGround,
    dayNight,
    miniMap,
    grass,
    player,
    bodyBroom,
    airStreaks,
    nearDetail: new NearDetail(),
    landBelow,
    eye,
    shadowFocus,
    godRays,
    sky,
  };
}
