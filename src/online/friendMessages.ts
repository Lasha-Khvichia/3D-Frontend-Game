import { fireSection } from "../save/sections/fireSection";
import { weatherSection } from "../save/sections/weatherSection";
import { isFiniteNumber, isNumberList, isPlainObject, isWholeNumber } from "../save/shapeChecks";
import type { OpeningState } from "../world/openings/OpeningState";
import type { Sown } from "../world/farm/crops/CropField";
import { areSownSquares } from "../world/farm/crops/savedCrops";
import type { HeldSpell } from "../world/weather/HeldWeather";

/** Longer than any message this game sends. */
const LONGEST = 250_000;
/** No clock is past fifty years, and nobody is further off than this: numbers from outside must be sane. */
const LATEST_HOUR = 50 * 365 * 24;
const FURTHEST = 100_000;

/** How somebody gets about. */
export const WAYS = ["walk", "fly", "swim"] as const;
export type Way = (typeof WAYS)[number];

/** Where a player is at one moment. `at` is their own clock, in milliseconds; `y` is the middle of the body. */
export type Moment = {
  readonly at: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly way: Way;
  /** In their menu, so their game stands still. */
  readonly paused: boolean;
};

/** One door or shutter that was left another way: its place in the list, and how it is now. */
export type OpeningChange = OpeningState & { readonly index: number };

/** Everything the friend is told that must arrive. */
export type FriendMessage =
  /** The host's world, for a guest who has just come in; the field follows in pieces. */
  | {
      readonly type: "enter";
      readonly hours: number;
      readonly running: boolean;
      readonly spells: readonly HeldSpell[];
      readonly out: readonly string[];
      readonly openings: readonly OpeningChange[];
      readonly x: number;
      readonly z: number;
      readonly yaw: number;
    }
  | { readonly type: "time"; readonly hours: number; readonly running: boolean }
  | { readonly type: "weather"; readonly spells: readonly HeldSpell[] }
  | {
      readonly type: "field";
      readonly tilled: readonly number[];
      readonly sown: readonly Sown[];
      readonly taken: readonly number[];
    }
  | { readonly type: "fires"; readonly out: readonly string[] }
  | { readonly type: "openings"; readonly openings: readonly OpeningChange[] }
  | { readonly type: "bye" };

const isPlace = (value: unknown): value is number =>
  isFiniteNumber(value) && Math.abs(value) < FURTHEST;
const isHour = (value: unknown): value is number =>
  isFiniteNumber(value) && value >= 0 && value < LATEST_HOUR;
const isOpeningChange = (one: unknown): boolean =>
  isPlainObject(one) &&
  isWholeNumber(one.index) &&
  (one.open === 0 || one.open === 1 || one.open === -1) &&
  typeof one.locked === "boolean";
const areOpenings = (list: unknown): boolean => Array.isArray(list) && list.every(isOpeningChange);
const isField = ({ tilled, sown, taken }: { readonly [key: string]: unknown }): boolean =>
  isNumberList(tilled) &&
  isNumberList(taken) &&
  areSownSquares(sown) &&
  sown.every(({ sownAt, watered }) => isHour(sownAt) && watered.every(isHour));

/** What each message must hold. The friend's game may be changed, broken or older: nothing is taken on trust. */
const FITS: Readonly<Record<string, (data: { readonly [key: string]: unknown }) => boolean>> = {
  enter: (data) =>
    isHour(data.hours) &&
    typeof data.running === "boolean" &&
    [data.x, data.z, data.yaw].every(isPlace) &&
    areOpenings(data.openings) &&
    weatherSection.fits({ spells: data.spells }) &&
    fireSection.fits({ out: data.out }),
  time: (data) => isHour(data.hours) && typeof data.running === "boolean",
  weather: (data) => weatherSection.fits({ spells: data.spells }),
  field: isField,
  fires: (data) => fireSection.fits({ out: data.out }),
  openings: (data) => areOpenings(data.openings),
  bye: () => true,
};

function isMessage(data: unknown): data is FriendMessage {
  if (!isPlainObject(data) || typeof data.type !== "string") return false;
  return Object.hasOwn(FITS, data.type) && FITS[data.type]!(data);
}

/** A message from the friend, or null for anything this game would not have sent. */
export function readMessage(text: string): FriendMessage | null {
  const data = parsed(text);
  return isMessage(data) ? data : null;
}

export function writeMoment({ at, x, y, z, yaw, pitch, way, paused }: Moment): string {
  const place = [x, y, z, yaw, pitch].map((value) => Math.round(value * 1000) / 1000);
  return JSON.stringify([Math.round(at), ...place, WAYS.indexOf(way), paused ? 1 : 0]);
}

export function readMoment(text: string): Moment | null {
  const data = parsed(text);
  if (!isNumberList(data) || data.length !== 8) return null;
  const [at, x, y, z, yaw, pitch, wayAt, paused] = data as [number, ...number[]];
  const way = WAYS[wayAt!];
  if (!way || ![x, y, z, yaw, pitch].every(isPlace)) return null;
  return { at, x: x!, y: y!, z: z!, yaw: yaw!, pitch: pitch!, way, paused: paused === 1 };
}

function parsed(text: string): unknown {
  if (text.length > LONGEST) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
