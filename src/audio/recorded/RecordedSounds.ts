import type { Surface } from "../../world/GroundSurfaces";
import { cutTake, type Cut } from "./cutTake";

/** Everything a take can be of: a step on each ground, on soaked ground, and in the water. */
export type Recorded = Surface | "mud" | "stroke" | "splash";

/** The takes in `takes/`, named `<what>-<number>.mp3`. An empty folder is an empty list. */
const TAKES = import.meta.glob<string>("./takes/*.mp3", {
  query: "?url",
  import: "default",
  eager: true,
});
/** Seconds one sound may last: a step is short, a splash rings on. */
const LONGEST_STEP = 0.45;
const LONGEST: Partial<Record<Recorded, number>> = { water: 0.7, stroke: 0.9, splash: 1.8 };
/** Seconds a cut fades out over, so none ends in a click. */
const FADE = 0.05;

type Sound = { readonly buffer: AudioBuffer; readonly cut: Cut };

/**
 * Sounds from recordings. Each take is several of one sound in a row; it is
 * cut into its separate sounds as it loads (`cutTake`), and one is picked at
 * random each time, never the same twice running. Whatever has no take is
 * made in code instead, so the game is whole with none of them.
 *
 * The takes are kept out of git: see `README.md` in this folder.
 */
export class RecordedSounds {
  private readonly sounds = new Map<string, Sound[]>();
  private readonly last = new Map<string, number>();

  constructor(private readonly context: BaseAudioContext) {
    for (const [path, url] of Object.entries(TAKES)) void this.load(path, url);
  }

  has(what: Recorded): boolean {
    return this.sounds.has(what);
  }

  /** Plays one of them, `level` times as loud and `pitch` times as high. */
  play(what: Recorded, into: AudioNode, at: number, level: number, pitch: number): void {
    const sounds = this.sounds.get(what);
    if (!sounds) return;
    const step = 1 + Math.floor(Math.random() * Math.max(1, sounds.length - 1));
    const index = ((this.last.get(what) ?? 0) + step) % sounds.length;
    this.last.set(what, index);
    const { buffer, cut } = sounds[index]!;
    const lasts = cut.seconds / pitch;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(level * cut.gain, at);
    gain.gain.setValueAtTime(level * cut.gain, at + Math.max(0, lasts - FADE));
    gain.gain.linearRampToValueAtTime(0, at + lasts);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    source.connect(gain).connect(into);
    source.start(at, cut.start, cut.seconds);
  }

  private async load(path: string, url: string): Promise<void> {
    const what = /([a-z]+)-\d+\.mp3$/.exec(path)?.[1];
    if (!what) return;
    try {
      const file = await (await fetch(url)).arrayBuffer();
      const buffer = await this.context.decodeAudioData(file);
      const longest = LONGEST[what as Recorded] ?? LONGEST_STEP;
      const cuts = cutTake(buffer.getChannelData(0), buffer.sampleRate, longest);
      const sounds = cuts.map((cut) => ({ buffer, cut }));
      if (sounds.length > 0) this.sounds.set(what, [...(this.sounds.get(what) ?? []), ...sounds]);
    } catch (reason) {
      console.warn(`The recording ${path} could not be read; that sound is made in code.`, reason);
    }
  }
}
