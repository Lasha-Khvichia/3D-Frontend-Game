import { smoothStep } from "../world/blend";
import type { WeatherState } from "../world/weather/weatherState";
import { loopNoise, whiteNoise } from "./noiseBuffers";
import { LoopMix } from "./recorded/LoopMix";
import { levelFor } from "./recorded/makeLoop";
import type { RecordedSounds } from "./recorded/RecordedSounds";
import type { Looping } from "./recorded/takeNames";

/** Seconds a change of rain takes to be heard, so a shower fades in rather than switching on. */
const EASE = 0.6;
/**
 * How loud the heaviest rain is, out in the open: about 10 LUFS over a
 * walking step, as a real downpour is. Set by measured loudness, never by
 * comparing levels — a steady hiss is far louder than a click of the same
 * peak, and at 0.5 a downpour drowned every other sound by 27 dB.
 */
const LOUDEST = 0.07;
/** The same loudness for the recordings, in LUFS. */
const RECORDED = levelFor(-25);
/** How hard it rains when a drizzle starts to turn into a downpour, and when it is all downpour. */
const HARDER = 0.25;
const POURING = 0.8;
/** Under a roof the rain is on the tiles: duller, and a little quieter. */
const OUTDOOR_TOP = 7500;
const INDOOR_TOP = 900;
const INDOOR_SHARE = 0.6;
/** A recording of rain on a roof has the roof in it already, so only its level comes down. */
const RECORDED_INDOOR_SHARE = 0.25;

/**
 * Rain as it sounds: recordings of a drizzle, a downpour, hail, and rain on a
 * roof heard from under it. Made in code it is noise, cut below 400 Hz so it
 * hisses rather than roars, and rounded off above; indoors the top is taken
 * off, the way a roof does. Hail is harder, sleet softer, snow silent.
 */
export class RainSound {
  private readonly level: GainNode;
  private readonly top: BiquadFilterNode;
  private readonly takes: LoopMix;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    recorded: RecordedSounds,
  ) {
    this.takes = new LoopMix(recorded, into, ["drizzle", "downpour", "roof", "hail"]);
    const bottom = context.createBiquadFilter();
    bottom.type = "highpass";
    bottom.frequency.value = 400;
    this.top = context.createBiquadFilter();
    this.top.type = "lowpass";
    this.top.frequency.value = OUTDOOR_TOP;
    this.level = context.createGain();
    this.level.gain.value = 0;
    bottom.connect(this.top).connect(this.level).connect(into);
    loopNoise(context, whiteNoise(context, 4), bottom);
  }

  update(weather: Readonly<WeatherState>, indoors: boolean): void {
    const now = this.context.currentTime;
    const hardness = weather.form === "hail" ? 1.4 : weather.form === "sleet" ? 0.6 : 1;
    const falling = weather.form === "snow" || weather.form === "none" ? 0 : weather.precipitation;
    const loud = falling ** 0.7 * hardness;
    const recorded = RECORDED * loud * (indoors ? RECORDED_INDOOR_SHARE : 1);
    const made = this.takes.fade(recorded, takesFor(weather, indoors), EASE);
    const share = indoors ? INDOOR_SHARE : 1;
    this.level.gain.setTargetAtTime(LOUDEST * loud * share * made, now, EASE);
    const top = indoors ? INDOOR_TOP : OUTDOOR_TOP * (weather.form === "hail" ? 1.3 : 1);
    this.top.frequency.setTargetAtTime(top, now, EASE);
  }
}

/** Which recordings are heard, and how much of each. */
function takesFor(
  weather: Readonly<WeatherState>,
  indoors: boolean,
): Partial<Record<Looping, number>> {
  if (indoors) return { roof: 1 };
  if (weather.form === "hail") return { hail: 1 };
  const downpour = smoothStep(HARDER, POURING, weather.precipitation);
  return { drizzle: 1 - downpour, downpour };
}
