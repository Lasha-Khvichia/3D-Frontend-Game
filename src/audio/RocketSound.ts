import { brownNoise, loopNoise } from "./noiseBuffers";
import { levelFor } from "./recorded/makeLoop";
import type { RecordedLoop } from "./recorded/RecordedLoop";
import type { RecordedSounds } from "./recorded/RecordedSounds";

/** Its loudness at full push, in LUFS: over the rushing air, under near thunder. */
const LOUDEST = levelFor(-20);
/** What brings the made sound to the same. */
const MADE = 0.52;
/** Seconds one lick of the flame lasts before the next, at most. */
const LICKS_EVERY = 0.07;
/** Hertz: the roar just lit, and how much higher it is at full push. */
const LOW_NOTE = 140;
const RISES = 160;

/** The rocket under the broom, for as long as it burns. */
export class RocketSound {
  private readonly made: GainNode;
  private readonly note: BiquadFilterNode;
  private readonly take: RecordedLoop;
  private nextLick = 0;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    recorded: RecordedSounds,
  ) {
    this.take = recorded.loop("rocket", into);
    this.note = context.createBiquadFilter();
    this.note.type = "lowpass";
    this.note.Q.value = 1.1;
    this.note.frequency.value = LOW_NOTE;
    this.made = context.createGain();
    this.made.gain.value = 0;
    this.note.connect(this.made).connect(into);
    loopNoise(context, brownNoise(context, 5), this.note);
  }

  /** `burning` is 0 with the rocket out, 1 at full push. */
  update(burning: number): void {
    const now = this.context.currentTime;
    const loud = LOUDEST * burning;
    this.take.fade(loud, 0.15);
    if (this.take.ready || now < this.nextLick) return;
    this.made.gain.setTargetAtTime(MADE * loud * (0.7 + 0.6 * Math.random()), now, 0.04);
    this.note.frequency.setTargetAtTime(LOW_NOTE + RISES * burning, now, 0.2);
    this.nextLick = now + LICKS_EVERY * (0.3 + 0.7 * Math.random());
  }
}
