import type { BaseTexture } from "@babylonjs/core/Materials/Textures/baseTexture";
import { SEA_WAVES } from "./waveSpectrum";

/**
 * This frame's water, shared by the sea and every river. `SeaWaves` and
 * `RipplePool` set it; `WaterPlugin` hands it to the shaders. As built it is
 * flat, still water, so a scene that never sets it still draws.
 */
export const waterField = {
  /** Each wave: its run along x and z in radians a metre, where it is in its cycle, its height. */
  waves: new Array<number>(SEA_WAVES * 4).fill(0),
  /** Each wave: how far its crests lean along x and z, how much that folds them, its length. */
  leans: new Array<number>(SEA_WAVES * 4).fill(0),
  /** The place the waves' cycles are counted from. Near the player, so they keep their precision. */
  anchorX: 0,
  anchorZ: 0,
  /** Metres the open sea rises over still water at most, or near enough. */
  rise: 0,
  /** Metres the water's edge washes up and down, and where it is in that. */
  swash: 0,
  swashPhase: 0,
  /** 0 no whitecaps, 1 a storm's. */
  whitecaps: 0,
  /** How strongly the wind roughens the water between the waves. */
  roughness: 0.2,
  /** How far the wind has carried that roughness, for two layers of it. */
  drift: [0, 0, 0, 0] as [number, number, number, number],
  /** The view being drawn is from under the water, where its surface mirrors no sky. */
  fromBelow: false,
  /** The sea bed round the player: heights over the sea's level. Null until the ground has grown. */
  bed: null as BaseTexture | null,
  bedX: 0,
  bedZ: 0,
  bedSize: 1,
  /** The moving water round the player: slopes and foam. */
  pool: null as BaseTexture | null,
  poolX: 0,
  poolZ: 0,
  poolSize: 1,
  /** 0 while nothing has stirred it. */
  poolShown: 0,
};
