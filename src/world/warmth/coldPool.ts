import { HOURS_PER_DAY } from "../calendar/calendar";
import { halfDayHours, SOLAR_NOON_HOUR } from "../celestialPath";
import { clamp01, lerp, smoothStep } from "../blend";

/** Hours of a clear night in which most of the cold gathers, and of sun in which it is gone. */
const GATHERS = 3.5;
const BURNS_OFF = 1.2;
/** Metres a second of wind up to which the night air lies still, and at which it is all stirred. */
const STILL = 2;
const STIRRED = 6;

/** Degrees it is colder at the bottom of a hollow, and warmer on a slope over it. */
const IN_A_HOLLOW = 6;
const ON_A_SLOPE = 2;
/** Metres over the ground up to which that cold lies thick. */
const LIES = 35;
/** Degrees it is warmer over the cold air, and the metres up between which that is felt. */
const OVER_IT = 3;
const OVER_FROM = 20;
const OVER_MOST = 110;
const OVER_NONE = 600;

/**
 * How far the night's air has settled into layers, 0 by day to 1 at the end of
 * a clear, calm night. Cloud keeps the ground warm, and wind stirs the air.
 */
export function nightStillness(totalHours: number, cover: number, wind: number): number {
  const half = halfDayHours(totalHours);
  const night = HOURS_PER_DAY - 2 * half;
  const sinceSunset = (totalHours - SOLAR_NOON_HOUR - half + HOURS_PER_DAY * 2) % HOURS_PER_DAY;
  const gathered = 1 - Math.exp(-Math.min(sinceSunset, night) / GATHERS);
  const left = Math.exp(-Math.max(0, sinceSunset - night) / BURNS_OFF);
  return gathered * left * (1 - cover) * (1 - smoothStep(STILL, STIRRED, wind));
}

/**
 * Degrees that a still night adds at a point. The ground cools under a clear
 * sky and cools the air on it; that air is heavy, runs downhill like water
 * and gathers in the hollows, and warmer air lies over it. `hollow` is 1 at
 * the bottom of a valley, 0 on the flat, and -1 on a ridge.
 */
export function nightAir(stillness: number, hollow: number, clearance: number): number {
  if (stillness < 0.01) return 0;
  const low = hollow > 0 ? -IN_A_HOLLOW * hollow : -ON_A_SLOPE * hollow;
  const over = smoothStep(OVER_FROM, OVER_MOST, clearance);
  const lid = OVER_IT * over * (1 - smoothStep(OVER_MOST, OVER_NONE, clearance));
  return stillness * (low * Math.exp(-Math.max(0, clearance) / LIES) + lid);
}

/** Metres round a point at which the ground is asked for its height, and the drop that makes a hollow. */
const ROUND = 140;
const DEEP = 28;
const SIDES = 8;

/** How deep in a hollow a point is: 1 in a valley, 0 on the flat, -1 on a ridge. */
export function hollowAt(
  heightAt: (x: number, z: number) => number,
  { x, z }: { readonly x: number; readonly z: number },
): number {
  const here = heightAt(x, z);
  let higher = 0;
  for (let side = 0; side < SIDES; side += 1) {
    const turn = (side / SIDES) * Math.PI * 2;
    higher += heightAt(x + Math.sin(turn) * ROUND, z + Math.cos(turn) * ROUND) - here;
  }
  return lerp(-1, 1, clamp01(0.5 + higher / SIDES / DEEP / 2));
}
