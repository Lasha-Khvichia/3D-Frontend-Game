import type { Boar, BoarMood } from "./Boar";

/** Metres within which a calm boar's rooting is worth hearing. */
const HEARD_WITHIN = 45;
/** Seconds between a calm boar's grunts, on average. */
const GRUNTS_EVERY = 11;

/**
 * How hard a boar grunts in this step, 0 for not at all: a sharp one as it
 * notices you or comes for you, and a soft one now and then while it roots.
 * Its own chance, not the boars' seeded one, which would change what they do.
 */
export function gruntOf(boar: Boar, before: BoarMood, away: number, seconds: number): number {
  if (boar.mood !== before) {
    if (boar.mood === "charge") return 1;
    if (boar.mood === "wary") return 0.6;
  }
  const calm = boar.mood === "root" || boar.mood === "wander";
  return calm && away < HEARD_WITHIN && Math.random() < seconds / GRUNTS_EVERY ? 0.25 : 0;
}
