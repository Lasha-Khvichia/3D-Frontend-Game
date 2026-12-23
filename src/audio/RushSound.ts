import { rushOf } from "../player/flight/broomSpeeds";
import { brownNoise, loopNoise } from "./noiseBuffers";
import { levelFor } from "./recorded/makeLoop";
import type { RecordedLoop } from "./recorded/RecordedLoop";
import type { RecordedSounds } from "./recorded/RecordedSounds";

/** Its loudness in a steep dive, in LUFS: a little over the rain. */
const LOUDEST = levelFor(-23);
/** What brings the made sound to the same. */
const MADE = 1.15;
/** Seconds one flutter of the air lasts before the next, at most. */
const FLUTTERS_EVERY = 0.16;
/** Hertz: the note of the air at a trot, and how much higher it is at full rush. */
const LOW_NOTE = 260;
const RISES = 900;

/** The air rushing past the ears, on the broom or in a long fall: louder and higher with speed. */
export class RushSound {
  private readonly made: GainNode;
  private readonly note: BiquadFilterNode;
  private readonly take: RecordedLoop;
  private nextFlutter = 0;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    recorded: RecordedSounds,
  ) {
    this.take = recorded.loop("rush", into);
    this.note = context.createBiquadFilter();
    this.note.type = "bandpass";
    this.note.Q.value = 0.5;
    this.note.frequency.value = LOW_NOTE;
    this.made = context.createGain();
    this.made.gain.value = 0;
    this.note.connect(this.made).connect(into);
    loopNoise(context, brownNoise(context, 6), this.note);
  }

  /** `speed` is metres a second of air past the ears. */
  update(speed: number): void {
    const now = this.context.currentTime;
    const rush = rushOf(speed);
    const loud = LOUDEST * rush ** 1.2;
    this.take.fade(loud, 0.25);
    if (this.take.ready || now < this.nextFlutter) return;
    this.made.gain.setTargetAtTime(MADE * loud * (0.75 + 0.5 * Math.random()), now, 0.09);
    this.note.frequency.setTargetAtTime(LOW_NOTE + RISES * rush, now, 0.2);
    this.nextFlutter = now + FLUTTERS_EVERY * (0.3 + 0.7 * Math.random());
  }
}
