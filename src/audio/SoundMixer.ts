/** The sounds that share a volume of their own in the settings. */
export type SoundGroup = "weather" | "footsteps" | "water" | "animals" | "houses" | "tools";

/** A way in for the sounds of each group. */
export type Channels = Readonly<Record<SoundGroup, AudioNode>>;

/** Seconds a changed volume takes to be reached: quick, but no click. */
const EASE = 0.05;

/**
 * The volume of each group of sounds, under the main volume. A group can lead
 * to several places, because a splash is heard in the water and the sea
 * through the air: every way in of one group moves together.
 */
export class SoundMixer {
  private readonly ways: { readonly group: SoundGroup; readonly level: GainNode }[] = [];
  private volumes: Readonly<Partial<Record<SoundGroup, number>>> = {};

  constructor(private readonly context: BaseAudioContext) {}

  /** A new way in for a group, leading to `into`. */
  channel(group: SoundGroup, into: AudioNode): AudioNode {
    const level = this.context.createGain();
    level.gain.value = this.volumeOf(group);
    level.connect(into);
    this.ways.push({ group, level });
    return level;
  }

  /** 0 silent to 1 as loud as the game is balanced for. */
  volumeOf(group: SoundGroup): number {
    return this.volumes[group] ?? 1;
  }

  setVolumes(volumes: Readonly<Record<SoundGroup, number>>): void {
    this.volumes = volumes;
    for (const { group, level } of this.ways) {
      level.gain.setTargetAtTime(volumes[group], this.context.currentTime, EASE);
    }
  }
}
