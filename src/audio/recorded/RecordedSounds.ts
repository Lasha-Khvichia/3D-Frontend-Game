import { cutTake, type Cut } from "./cutTake";
import { makeLoop } from "./makeLoop";
import { RecordedLoop } from "./RecordedLoop";
import { cutRule, isLooping, type Looping, type Single } from "./takeNames";

/** The takes in `takes/`, named `<what>-<number>.mp3`. An empty folder is an empty list. */
const TAKES = import.meta.glob<string>("./takes/*.mp3", {
  query: "?url",
  import: "default",
  eager: true,
});
/** The share of a cut it fades out over: a click otherwise, or a creak stopped dead. */
const FADE = 0.15;

type Sound = { readonly buffer: AudioBuffer; readonly cut: Cut };

/**
 * Sounds from recordings, of two kinds. A take of footsteps, birds or thunder
 * is cut into its separate sounds as it loads (`cutTake`), and one is picked
 * at random each time, never the same twice running. A take of rain, wind or
 * fire goes round and round (`makeLoop`). Whatever has no take is made in
 * code instead, so the game is whole with none of them.
 *
 * The takes are kept out of git: see `README.md` in this folder.
 */
export class RecordedSounds {
  private readonly sounds = new Map<string, Sound[]>();
  private readonly last = new Map<string, number>();
  private readonly loops = new Map<Looping, RecordedLoop>();

  /** Loads every take, or only those `wanted`. */
  constructor(
    private readonly context: BaseAudioContext,
    wanted: (what: string) => boolean = (what) => what !== "click",
  ) {
    for (const [path, url] of Object.entries(TAKES)) {
      const what = /([a-z]+)-\d+\.mp3$/.exec(path)?.[1];
      if (what && wanted(what)) void this.load(what, path, url);
    }
  }

  has(what: Single): boolean {
    return this.sounds.has(what);
  }

  /** The one loop of this sound. It is silent, and not `ready`, until its take has loaded. */
  loop(what: Looping, into: AudioNode): RecordedLoop {
    const loop = new RecordedLoop(this.context, into);
    this.loops.set(what, loop);
    return loop;
  }

  /**
   * Plays one of them, `level` times as loud and `pitch` times as high.
   * Answers how many seconds it lasts.
   */
  play(what: Single, into: AudioNode, at: number, level: number, pitch: number): number {
    const sounds = this.sounds.get(what);
    if (!sounds) return 0;
    const step = 1 + Math.floor(Math.random() * Math.max(1, sounds.length - 1));
    const index = ((this.last.get(what) ?? 0) + step) % sounds.length;
    this.last.set(what, index);
    const { buffer, cut } = sounds[index]!;
    const lasts = cut.seconds / pitch;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(level * cut.gain, at);
    gain.gain.setValueAtTime(level * cut.gain, at + lasts * (1 - FADE));
    gain.gain.linearRampToValueAtTime(0, at + lasts);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    source.connect(gain).connect(into);
    source.start(at, cut.start, cut.seconds);
    return lasts;
  }

  private async load(what: string, path: string, url: string): Promise<void> {
    try {
      const file = await (await fetch(url)).arrayBuffer();
      const buffer = await this.context.decodeAudioData(file);
      if (isLooping(what)) {
        this.loops.get(what)?.start(await makeLoop(this.context, buffer));
        return;
      }
      const cuts = cutTake(buffer.getChannelData(0), buffer.sampleRate, cutRule(what));
      const sounds = cuts.map((cut) => ({ buffer, cut }));
      if (sounds.length > 0) this.sounds.set(what, [...(this.sounds.get(what) ?? []), ...sounds]);
    } catch (reason) {
      console.warn(`The recording ${path} could not be read; that sound is made in code.`, reason);
    }
  }
}
