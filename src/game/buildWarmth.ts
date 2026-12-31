import type { Scene } from "@babylonjs/core/scene";
import { BodyWarmth } from "../player/warmth/BodyWarmth";
import { AirHere } from "../world/warmth/AirHere";
import { Breath } from "../world/warmth/Breath";
import { DoorMist } from "../world/warmth/DoorMist";
import { RoomDust } from "../world/warmth/RoomDust";
import type { Land } from "./buildLand";
import type { Village } from "./buildVillage";

/** The air round the player, what can be seen of it, and how warm it leaves them. */
export function buildWarmth(scene: Scene, { terrain }: Land, { houseAir }: Village) {
  return {
    airHere: new AirHere(houseAir, terrain),
    bodyWarmth: new BodyWarmth(),
    roomDust: new RoomDust(scene, houseAir),
    doorMist: new DoorMist(scene, houseAir),
    breath: new Breath(scene),
  };
}
