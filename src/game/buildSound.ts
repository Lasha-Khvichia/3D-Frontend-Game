import type { Scene } from "@babylonjs/core/scene";
import { rightOf } from "../audio/rightOf";
import { SoundScape } from "../audio/SoundScape";
import type { RustlingTree } from "../audio/LeafRustle";
import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import { StrideTracker } from "../player/StrideTracker";
import type { Hearth } from "../world/fire/Hearth";
import { insideFootprint } from "../world/footprint";
import { GroundSurfaces } from "../world/GroundSurfaces";
import { isUnderWater } from "../world/UnderwaterFog";
import { nearestSea } from "../world/water/nearestSea";
import { openSeaAt } from "../world/water/shoreRules";
import { waterField } from "../world/water/waterField";
import type { House } from "../world/houses/buildHouse";
import type { Land } from "./buildLand";
import type { WorldWater } from "./buildWater";
import type { WorldWeather } from "./buildWeather";

/** Feet this far off the ground are on a roof or a ladder, not inside the house below. */
const ON_THE_FLOOR = 1;

/**
 * Every sound, wired to what it follows: the weather, the trees, houses and fires
 * round the player, their footsteps on the ground under them, their splashes
 * and strokes in water, and thunder after each strike. `strides` is stepped in `stepWorld`.
 */
export function buildSound(
  scene: Scene,
  land: Land,
  houses: readonly House[],
  trees: readonly RustlingTree[],
  hearths: readonly Hearth[],
  weather: WorldWeather,
  water: WorldWater,
) {
  const { eye, player } = land;
  const { shelter } = weather.falling;
  const floors = houses.map((house) => house.footprint);
  const feet = (): number => eye.y - PLAYER_HEIGHT / 2;
  const shore = { away: 0, towardX: 0, towardZ: 1 };
  const { camera } = player.controller;
  const sound = new SoundScape(scene, {
    weather: weather.weather.aloft,
    dayNight: land.dayNight,
    listener: { position: eye, rotation: player.controller.camera.rotation },
    trees,
    // Each hearth is in the house at the same place in the list.
    fires: hearths.map((hearth, i) => ({
      point: hearth.firePoint,
      floor: floors[i]!,
      burns: () => hearth.isLit,
    })),
    sea: () => {
      nearestSea(land.terrain, eye.x, eye.z, shore);
      const right = rightOf(shore.towardX, shore.towardZ, camera.rotation.y);
      const open = openSeaAt(water.waves.depthAt(eye.x, eye.z));
      const { height } = water.waves;
      return { away: shore.away, right, height, wash: waterField.swashPhase, open };
    },
    ploughing: () => weather.snow.pushed,
    airSpeed: () => player.controller.airSpeed,
    rocket: () => player.controller.flight.burning,
    indoors: () => shelter.covers(eye.x, eye.z, eye.y),
    insideHouse: () =>
      feet() < ON_THE_FLOOR && floors.some((floor) => insideFootprint(floor, eye.x, eye.z)),
    // The camera, not `eye`: that is the middle of the body, under water at every swim.
    underWater: () => isUnderWater(land.winterGround, player.controller.camera.position),
  });
  weather.lightning.onStrike((strike) => sound.thunder(strike));
  water.splashes.onSound((heard) => sound.water(heard));

  const ground = new GroundSurfaces(
    scene,
    land.terrain,
    land.winterGround,
    weather.snow,
    shelter,
    floors,
    player.controller.bean,
  );
  const strides = new StrideTracker(player.controller, (stride) => {
    if (sound.listening) sound.footstep(ground.at(eye.x, eye.z, feet()), stride);
    // Heard first: the print it leaves would make the snow sound trodden.
    weather.snow.stride(stride, player.controller.bean.rotation.y);
  });
  return { sound, strides };
}
