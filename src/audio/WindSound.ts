import { smoothStep } from "../world/blend";
import type { WeatherState } from "../world/weather/weatherState";
import { brownNoise, loopNoise } from "./noiseBuffers";
import { LoopMix } from "./recorded/LoopMix";
import { levelFor } from "./recorded/makeLoop";
import type { RecordedSounds } from "./recorded/RecordedSounds";

/** Metres a second below which the wind makes no sound worth hearing. */
const STILL = 2.5;
/** Wind this strong is as loud as it gets. */
const GALE = 18;
const LOUDEST = 0.6;
/** The same loudness for the recordings, in LUFS. */
const RECORDED = levelFor(-20);
/** Through a wall a recorded wind keeps only its low notes. */
const WALL_TOP = 450;
const OPEN_TOP = 16000;
/** Seconds between gusts, at most. */
const GUST_EVERY = 5;

/**
 * Wind: a recorded breeze that turns into a gale as it rises, or low noise
 * made in code whose loudness and brightness rise with its speed. Gusts swell
 * and die away rather than a steady hiss. Indoors it is a muffled roar round
 * the walls.
 */
export class WindSound {
  private readonly level: GainNode;
  private readonly tone: BiquadFilterNode;
  private readonly wall: BiquadFilterNode;
  private readonly takes: LoopMix;
  private gust = 0;
  private nextGust = 0;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    recorded: RecordedSounds,
  ) {
    this.wall = context.createBiquadFilter();
    this.wall.type = "lowpass";
    this.wall.frequency.value = OPEN_TOP;
    this.wall.connect(into);
    this.takes = new LoopMix(recorded, this.wall, ["breeze", "gale"]);
    this.tone = context.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.frequency.value = 400;
    this.level = context.createGain();
    this.level.gain.value = 0;
    this.tone.connect(this.level).connect(into);
    loopNoise(context, brownNoise(context, 8), this.tone);
  }

  update(weather: Readonly<WeatherState>, indoors: boolean): void {
    const now = this.context.currentTime;
    if (now >= this.nextGust) {
      this.gust = Math.random();
      this.nextGust = now + 1.5 + Math.random() * GUST_EVERY;
    }
    const strength = Math.min(1, Math.max(0, (weather.wind - STILL) / (GALE - STILL)));
    const gusting = strength * (0.65 + 0.35 * this.gust);
    const loud = gusting ** 1.3 * (indoors ? 0.35 : 1);
    const gale = smoothStep(0.25, 0.75, gusting);
    const made = this.takes.fade(RECORDED * loud, { breeze: 1 - gale, gale }, 1.2);
    this.wall.frequency.setTargetAtTime(indoors ? WALL_TOP : OPEN_TOP, now, 0.3);
    this.level.gain.setTargetAtTime(LOUDEST * loud * made, now, 1.2);
    const bright = (indoors ? 250 : 350) + (indoors ? 300 : 1100) * gusting;
    this.tone.frequency.setTargetAtTime(bright, now, 1.2);
  }
}
