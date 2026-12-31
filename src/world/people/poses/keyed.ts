import { Vector3 } from "@babylonjs/core/Maths/math.vector";

/** A value at a moment. `sharp` arrives at full speed, as a blow does, and not slowing down. */
export type Key<T> = { readonly at: number; readonly is: T; readonly sharp?: boolean };

/** How far a moment is from one key to the next, eased at both ends. */
function between<T>(keys: readonly Key<T>[], time: number): [from: T, to: T, share: number] {
  const next = keys.findIndex((key) => key.at > time);
  if (next === 0) return [keys[0]!.is, keys[0]!.is, 0];
  if (next < 0) return [keys.at(-1)!.is, keys.at(-1)!.is, 0];
  const [from, to] = [keys[next - 1]!, keys[next]!];
  const t = (time - from.at) / (to.at - from.at);
  return [from.is, to.is, to.sharp ? t * t : t * t * (3 - 2 * t)];
}

/** The number a row of keys gives at a moment. */
export function keyed(keys: readonly Key<number>[], time: number): number {
  const [from, to, share] = between(keys, time);
  return from + (to - from) * share;
}

/** The place a row of keys gives at a moment. */
export function keyedPlace(keys: readonly Key<Vector3>[], time: number, out: Vector3): Vector3 {
  const [from, to, share] = between(keys, time);
  Vector3.LerpToRef(from, to, share, out);
  return out;
}

/** Values at even steps round a loop, with a smooth curve through them. `phase` goes from 0 to 1. */
export function round(values: readonly number[], phase: number): number {
  const count = values.length;
  const place = (phase - Math.floor(phase)) * count;
  const index = Math.floor(place);
  const t = place - index;
  const v = (step: number): number => values[(index + step + count) % count]!;
  const [a, b, c, d] = [v(-1), v(0), v(1), v(2)];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
