import type { Ground } from "../terrain/Ground";
import type { Boar } from "./Boar";

/** Radians a second a boar turns, and metres a second squared it speeds up and slows by. */
const TURN = 3.4;
const ACCELERATE = 9;
/** Water this deep and ground this steep turn a boar back. */
const TOO_DEEP = 0.2;
const TOO_STEEP = 0.45;
/** How fast a shove from a blow dies away. */
const SHOVE_FADE = 6;
/** Leg strides per metre walked. */
const STRIDES = 4.2;

/** Metres a boar sinks into deep snow, and how much each metre of that slows it. */
const SINKS = 0.32;
const HELD_BACK = 1.6;

/** Half a boar's width, for keeping it out of trunks. */
const GIRTH = 0.35;

/** What a boar walks through: how deep the snow stands at a place, and the trunks it goes round. */
export type BoarCountry = {
  snowOver(x: number, z: number): number;
  keepOffTrunks(at: { x: number; z: number }, radius: number): void;
};

const slope = { x: 0, z: 0 };
const next = { x: 0, z: 0 };

/**
 * Moves a boar one step toward where it means to go, on the ground.
 *
 * It turns before it runs, eases into its pace, and keeps its feet on the
 * height grid. Water and slopes it will not take stop it short and make it
 * think again — so a boar never wades out to sea after you, and never climbs a
 * cliff to reach you. Deep snow slows it, and carries it past the depth of its
 * legs: a boar buried in a drift could not be seen coming. A trunk turns it
 * aside, so a tree is a thing to stand behind.
 */
export function walkBoar(boar: Boar, ground: Ground, country: BoarCountry, seconds: number): void {
  const toX = boar.targetX - boar.x;
  const toZ = boar.targetZ - boar.z;
  if (boar.pace > 0 && Math.hypot(toX, toZ) > 0.2) {
    const wanted = Math.atan2(toX, toZ);
    const turn = Math.atan2(Math.sin(wanted - boar.heading), Math.cos(wanted - boar.heading));
    boar.heading += Math.max(-TURN * seconds, Math.min(TURN * seconds, turn));
  }
  const change = boar.pace - boar.speed;
  boar.speed += Math.max(-ACCELERATE * seconds, Math.min(ACCELERATE * seconds, change));

  const fade = Math.max(0, 1 - SHOVE_FADE * seconds);
  const pace = boar.speed / (1 + HELD_BACK * Math.min(SINKS, country.snowOver(boar.x, boar.z)));
  next.x = boar.x + (Math.sin(boar.heading) * pace + boar.knockX) * seconds;
  next.z = boar.z + (Math.cos(boar.heading) * pace + boar.knockZ) * seconds;
  boar.knockX *= fade;
  boar.knockZ *= fade;

  country.keepOffTrunks(next, GIRTH);

  ground.slopeAt(next.x, next.z, slope);
  if (ground.waterDepthAt(next.x, next.z) > TOO_DEEP || Math.hypot(slope.x, slope.z) > TOO_STEEP) {
    boar.speed = 0;
    boar.moodTime = boar.moodLength;
    return;
  }
  boar.gait += Math.hypot(next.x - boar.x, next.z - boar.z) * STRIDES;
  boar.x = next.x;
  boar.z = next.z;
  boar.y = standsAt(ground, country, next.x, next.z);
}

/** How high a boar's feet are: on the ground, or on the snow it no longer sinks into. */
export function standsAt(ground: Ground, country: BoarCountry, x: number, z: number): number {
  return ground.heightAt(x, z) + Math.max(0, country.snowOver(x, z) - SINKS);
}
