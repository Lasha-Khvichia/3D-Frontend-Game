/** A recording that goes round and round, silent until its take has loaded and it is faded up. */
export class RecordedLoop {
  private readonly level: GainNode;
  private playing = false;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
  ) {
    this.level = context.createGain();
    this.level.gain.value = 0;
    this.level.connect(into);
  }

  /** Whether there is a recording to hear. */
  get ready(): boolean {
    return this.playing;
  }

  /** Starts it going round, from anywhere in it: two loops begun together never march in step. */
  start(loop: AudioBuffer): void {
    if (this.playing) return;
    this.playing = true;
    const source = this.context.createBufferSource();
    source.buffer = loop;
    source.loop = true;
    source.connect(this.level);
    source.start(0, Math.random() * loop.duration);
  }

  /** Moves it to `level`, taking about `ease` seconds. 1 is `LOOP_LUFS`. */
  fade(level: number, ease: number): void {
    this.level.gain.setTargetAtTime(level, this.context.currentTime, ease);
  }
}
