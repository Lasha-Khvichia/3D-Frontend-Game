import type { Scene } from "@babylonjs/core/scene";
import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import { PlayerInWater } from "../world/water/PlayerInWater";
import { RipplePool } from "../world/water/RipplePool";
import { SeaBedMap } from "../world/water/SeaBedMap";
import { SeaWaves } from "../world/water/SeaWaves";
import { SplashDrops } from "../world/water/SplashDrops";
import type { Land } from "./buildLand";

export type WorldWater = ReturnType<typeof buildWater>;

/**
 * Water that moves: the sea's waves, which the player floats on through the
 * ground they walk on, and what their body does to the water it is in.
 */
export function buildWater(scene: Scene, land: Land) {
  const { terrain, winterGround, player } = land;
  const { controller } = player;
  const waves = new SeaWaves(terrain.seaSurface, new SeaBedMap(scene, terrain.grid));
  winterGround.useWaves(waves);
  const wader = {
    bean: controller.bean,
    height: PLAYER_HEIGHT,
    get isSwimming(): boolean {
      return controller.isSwimming;
    },
  };
  // The still water's banks: a wave is far wider than the pool of ripples.
  const pool = new RipplePool(scene, terrain);
  const splashes = new PlayerInWater(wader, winterGround, pool, new SplashDrops(scene));
  return { waves, ripples: pool, splashes };
}
