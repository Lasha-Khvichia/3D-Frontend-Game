import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { clamp01, lerp } from "../../../blend";
import type { Footprint } from "../../../footprint";

/** How fast snow melts on a floor in a frost, against a warm one, and the degrees there between which that changes. */
export const IN_A_FROST = 1 / 20;
const MELTS_FROM = 0.5;
const MELTS_FULLY_AT = 11;
/** Metres from a burning fire within which its shine alone melts it, however cold the floor. */
const SHONE_ON = 2.2;

/** A house, as snow on its floor knows it. */
export type Room = {
  readonly floor: Footprint;
  readonly hearth: { readonly isLit: boolean; readonly firePoint: Vector3 };
  /** Degrees of the air that lies on its floor. */
  readonly airOnFloor: () => number;
};

/** How fast the air on a floor melts what lies there, 1 on a warm one. */
export const meltShare = (degrees: number): number =>
  lerp(IN_A_FROST, 1, clamp01((degrees - MELTS_FROM) / (MELTS_FULLY_AT - MELTS_FROM)));

/** How much of a burning fire's shine reaches snow this many metres off, 1 close to it. */
export const shineOn = (away: number): number => Math.min(1, SHONE_ON / away) ** 2;
