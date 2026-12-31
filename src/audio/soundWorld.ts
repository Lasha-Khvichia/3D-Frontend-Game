import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import type { WeatherState } from "../world/weather/weatherState";
import type { HeardFire } from "./fire/FireSound";
import type { RustlingTree } from "./LeafRustle";
import type { HeardSea } from "./sea/SeaSound";

/** What the sounds follow: the weather, the time and season, where the player is and faces. */
export type SoundWorld = {
  readonly weather: Readonly<WeatherState>;
  readonly dayNight: {
    readonly dayNumber: number;
    readonly currentHour: number;
    readonly sunAndMoon: { readonly sunHeight: number };
  };
  /** The player's ears: where they are, and the camera's turn, whose `y` is which way they face. */
  readonly listener: { readonly position: Vector3; readonly rotation: Vector3 };
  /** The trees near the player: the same list always, refilled as they move. */
  readonly trees: readonly RustlingTree[];
  readonly fires: readonly HeardFire[];
  /** The sea from here. */
  sea(): HeardSea;
  /** Metres of deep snow the player is pushing through: 0 standing still. */
  ploughing(): number;
  /** Metres a second of air past the ears: on the broom, or falling. */
  airSpeed(): number;
  /** How hard the broom's rocket burns: 0 with it out, 1 at full push. */
  rocket(): number;
  /** Under a roof: rain on the tiles, and everything outside muffled. */
  indoors(): boolean;
  /** Within a house's walls, where its timbers are heard. */
  insideHouse(): boolean;
  /** The player's eyes are under water, waves and all, where every sound is a blur. */
  underWater(): boolean;
};
