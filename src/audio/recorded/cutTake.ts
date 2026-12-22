/** One sound found in a take: where it is, in seconds, and what brings it to the common level. */
export type Cut = { readonly start: number; readonly seconds: number; readonly gain: number };

/** Seconds each look at the take covers. */
const LOOK = 0.005;
/** A sound begins where the take first reaches this share of its loudest moment... */
const BEGINS_AT = 0.16;
/** ...and none begins this soon after another: a heel and a toe are one step. */
const APART = 0.28;
/** Seconds kept before a sound begins, so its first edge is not cut off. */
const LEAD = 0.012;
/** Seconds of quiet left before the next one. */
const TAIL = 0.03;
/** A sound much softer than the take's others is a scuff between steps, not a step. */
const TOO_SOFT = 0.35;
/** The level every cut is brought to: its root mean square over its loudest tenth of a second. */
const LEVEL = 0.1;
const LOUDEST_OVER = 0.1;

/**
 * Finds the separate sounds in one take: a recording of eight footsteps gives
 * eight cuts, all brought to one level, each `longest` seconds at most. What
 * lies between them is never played.
 */
export function cutTake(samples: Float32Array, rate: number, longest: number): Cut[] {
  const look = Math.max(1, Math.round(LOOK * rate));
  const peaks = new Float32Array(Math.floor(samples.length / look));
  let highest = 0;
  for (let at = 0; at < peaks.length; at += 1) {
    let peak = 0;
    for (let i = at * look; i < (at + 1) * look; i += 1) {
      peak = Math.max(peak, Math.abs(samples[i]!));
    }
    peaks[at] = peak;
    highest = Math.max(highest, peak);
  }
  if (highest === 0) return [];
  const begins: number[] = [];
  let last = -Infinity;
  for (let at = 0; at < peaks.length; at += 1) {
    if (peaks[at]! < highest * BEGINS_AT) continue;
    if ((at - last) * LOOK >= APART) begins.push(at * LOOK);
    last = Math.max(last, begins.at(-1)! / LOOK);
  }
  const cuts = begins.map((begin, i) => {
    const start = Math.max(0, begin - LEAD);
    const next = begins[i + 1] ?? samples.length / rate;
    const seconds = Math.min(longest, next - TAIL - start);
    return { start, seconds, loudness: loudestOf(samples, rate, start, seconds) };
  });
  const usual = cuts.map((cut) => cut.loudness).sort((a, b) => a - b)[cuts.length >> 1] ?? 0;
  return cuts
    .filter((cut) => cut.seconds > LOUDEST_OVER && cut.loudness > usual * TOO_SOFT)
    .map(({ start, seconds, loudness }) => ({ start, seconds, gain: LEVEL / loudness }));
}

/** Root mean square over the loudest tenth of a second of one stretch. */
function loudestOf(samples: Float32Array, rate: number, start: number, seconds: number): number {
  const window = Math.round(LOUDEST_OVER * rate);
  const from = Math.round(start * rate);
  const to = Math.min(samples.length, Math.round((start + seconds) * rate));
  let sum = 0;
  let loudest = 0;
  for (let i = from; i < to; i += 1) {
    sum += samples[i]! ** 2;
    if (i - window >= from) sum -= samples[i - window]! ** 2;
    loudest = Math.max(loudest, sum);
  }
  return Math.sqrt(loudest / window);
}
