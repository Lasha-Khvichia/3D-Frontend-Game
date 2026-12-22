import type { WaterSound } from "../world/water/PlayerInWater";
import { playHit, playTone, type Hit, type Tone } from "./footsteps/playHit";

/** A body going in: the slap of the surface, the rush of water closing over, and the depth of it. */
const SLAP: Hit = water("bandpass", 1500, 0.5, 0, 0.008, 0.28, 1, 420);
const RUSH: Hit = water("bandpass", 900, 0.6, 0.06, 0.09, 0.6, 0.6, 350);
const DEPTH: Tone = { from: 95, to: 42, decay: 0.28, gain: 0.7 };
/** One drop falling back, and the seconds they fall over. */
const DROP: Hit = water("bandpass", 2600, 6, 0, 0.002, 0.03, 0.35, 3600);
const MOST_DROPS = 22;
const DROPS_FROM = 0.18;
const DROPS_OVER = 0.75;
/** An arm drawn through the water: a soft swell with no edge to it. */
const STROKE: Hit = water("bandpass", 700, 0.7, 0, 0.12, 0.34, 0.9, 380);
const STROKE_DROPS = 5;

const SPLASH_LEVEL = 0.45;
const STROKE_LEVEL = 0.2;

function water(
  filter: BiquadFilterType,
  frequency: number,
  q: number,
  delay: number,
  attack: number,
  decay: number,
  gain: number,
  sweepTo: number,
): Hit {
  return { filter, frequency, q, delay, attack, decay, gain, sweepTo };
}

/** A splash or a swimming stroke, made in code: louder and with more drops the harder it is. */
export function playWater(
  context: BaseAudioContext,
  into: AudioNode,
  noise: AudioBuffer,
  sound: WaterSound,
): void {
  const at = context.currentTime + 0.005;
  const pitch = 0.88 + Math.random() * 0.24;
  const splash = sound.kind === "splash";
  const level = splash
    ? SPLASH_LEVEL * (0.3 + 0.7 * sound.strength)
    : STROKE_LEVEL * (0.6 + 0.4 * sound.strength);
  if (splash) {
    playHit(context, into, noise, at, SLAP, pitch, level);
    playHit(context, into, noise, at, RUSH, pitch, level);
    playTone(context, into, at, DEPTH, pitch, level * sound.strength);
  } else {
    playHit(context, into, noise, at, STROKE, pitch, level);
  }
  const drops = splash ? Math.ceil(MOST_DROPS * sound.strength) : STROKE_DROPS;
  for (let drop = 0; drop < drops; drop += 1) {
    const when = at + DROPS_FROM + Math.random() * DROPS_OVER;
    playHit(context, into, noise, when, DROP, 0.6 + Math.random() * 0.9, level * Math.random());
  }
}
