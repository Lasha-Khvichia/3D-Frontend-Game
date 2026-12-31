import { clamp01, smoothStep } from "../blend";
import { CLOUD_BASE, CLOUD_TOP } from "../sky/cloudLayer";

/** Metres a second at which air rises over ground in full sun, in the middle of a warm column. */
const RISES = 4.2;
/** Heights of the sun, as the sine of its angle, between which the ground starts to warm the air. */
const SUN_LOW = 0.12;
const SUN_HIGH = 0.6;
/** What is left of it over wet ground, and over snow, which throws the sun back. */
const OVER_WET = 0.45;
const OVER_SNOW = 0.15;
/** Cover from which the sun no longer reaches the ground in patches. */
const SHUT_FROM = 0.75;
/** Rising air stops at this share of the height the day's columns reach (Allen, 2006). */
const REACHES = CLOUD_BASE * 1.25;
const FADES = 1.1;
/** Metres over the ground in which the first thin threads of it join into columns. */
const JOINS = 160;
/** The most of that curve, reached at about a quarter of the way up. */
const MOST = 0.457;
/** What rises between the columns comes down round them, slower and wider. */
const SINKS = 0.15;
/** Metres a second at which it rises inside a white cloud, and inside a storm. */
const IN_CLOUD = 3;
const IN_STORM = 11;

/** What the ground and the sky have ready for the air. */
export type RisingFrom = {
  /** The sine of the sun's height: 0 at the horizon, 1 straight up. */
  readonly sunHeight: number;
  readonly cover: number;
  readonly darkness: number;
  /** 0 dry ground to 1 soaked, and 0 bare to 1 white. */
  readonly wet: number;
  readonly snow: number;
  /** False over water, which the sun hardly warms. */
  readonly overLand: boolean;
};

/** How strongly the ground warms the air over it just now, 0 to 1. */
export function groundWarms(from: RisingFrom): number {
  if (!from.overLand) return 0;
  const sun = smoothStep(SUN_LOW, SUN_HIGH, from.sunHeight);
  const wet = 1 - (1 - OVER_WET) * from.wet;
  const snow = 1 - (1 - OVER_SNOW) * from.snow;
  return sun * wet * snow * (1 - smoothStep(SHUT_FROM, 1, from.cover));
}

/**
 * Metres a second at which the air at a point rises, or sinks if negative.
 *
 * The sun warms the ground, the ground warms the air on it, and that air goes
 * up in columns. Where a column reaches the clouds' height there is a cloud
 * on top of it, so `column` is how thick the cloud over the point is, or would
 * be on a damper day. `inCloud` is the cloud round the point itself.
 */
export function riseAt(
  from: RisingFrom,
  { altitude, clearance }: { readonly altitude: number; readonly clearance: number },
  column: number,
  inCloud: number,
): number {
  const up = clamp01(Math.max(0, clearance) / REACHES);
  const curve = Math.max(0, Math.cbrt(up) * (1 - FADES * up)) / MOST;
  const core = smoothStep(0.15, 0.8, column);
  const joined = smoothStep(0, JOINS, clearance);
  const warm = groundWarms(from) * RISES * curve * joined * (core - SINKS * (1 - core));
  const top = 1 - smoothStep(CLOUD_TOP - 700, CLOUD_TOP, altitude);
  const cloud = inCloud * top * (IN_CLOUD + (IN_STORM - IN_CLOUD) * from.darkness);
  return warm + cloud;
}
