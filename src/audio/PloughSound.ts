import { loopNoise } from "./noiseBuffers";
import { levelFor } from "./recorded/makeLoop";
import type { RecordedLoop } from "./recorded/RecordedLoop";
import type { RecordedSounds } from "./recorded/RecordedSounds";

/** Metres of snow pushed aside at which it is as loud as it gets. */
const DEEPEST = 1.2;
/** Its loudness there, in LUFS: a little over a walking step. */
const LOUDEST = levelFor(-33);
/** What brings the made sound to the same. */
const MADE = 0.29;
/** Seconds one crunch lasts before the next, at most. */
const CRUNCH_EVERY = 0.09;

/** A body pushing through deep snow: a soft crunching rush for as long as it moves. */
export class PloughSound {
  private readonly made: GainNode;
  private readonly take: RecordedLoop;
  private nextCrunch = 0;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    noise: AudioBuffer,
    recorded: RecordedSounds,
  ) {
    this.take = recorded.loop("plough", into);
    const body = context.createBiquadFilter();
    body.type = "bandpass";
    body.frequency.value = 1300;
    body.Q.value = 0.6;
    this.made = context.createGain();
    this.made.gain.value = 0;
    body.connect(this.made).connect(into);
    loopNoise(context, noise, body);
  }

  /** `pushed` is how many metres of snow the body is moving aside: 0 standing still. */
  update(pushed: number): void {
    const now = this.context.currentTime;
    const loud = LOUDEST * Math.sqrt(Math.min(1, pushed / DEEPEST));
    this.take.fade(loud, 0.1);
    if (this.take.ready || now < this.nextCrunch) return;
    this.made.gain.setTargetAtTime(MADE * loud * (0.35 + 1.3 * Math.random()), now, 0.02);
    this.nextCrunch = now + CRUNCH_EVERY * (0.3 + 0.7 * Math.random());
  }
}
