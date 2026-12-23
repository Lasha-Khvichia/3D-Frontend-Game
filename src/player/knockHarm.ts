/** What the body met since last asked: metres a second, and whether lightning did. */
export type Knocks = { fall: number; crash: number; bolt: boolean };

/** Metres a second a fall may end at and cost nothing: a jump off any roof in the village. */
const FALL_FREE = 22;
const FALL_COSTS = 5;
/** The same for running into something on the broom. */
const CRASH_FREE = 11;
const CRASH_COSTS = 2.5;
const BOLT = 35;

/** Health lost to a step's knocks: 0 for almost every step. */
export function knockHarm({ fall, crash, bolt }: Readonly<Knocks>): number {
  const fell = Math.max(0, fall - FALL_FREE) * FALL_COSTS;
  const hit = Math.max(0, crash - CRASH_FREE) * CRASH_COSTS;
  return fell + hit + (bolt ? BOLT : 0);
}
