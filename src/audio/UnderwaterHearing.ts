import { loopNoise } from "./noiseBuffers";
import { levelFor } from "./recorded/makeLoop";
import type { RecordedLoop } from "./recorded/RecordedLoop";
import type { RecordedSounds } from "./recorded/RecordedSounds";

/** The highest notes that still come through from above the water, in hertz. */
const FROM_ABOVE_TOP = 420;
/** And how much of them: most of a sound in the air is thrown back by the surface. */
const FROM_ABOVE_SHARE = 0.6;
/** A splash or an arm is in the water with the player, so more of it is heard. */
const IN_WATER_TOP = 1100;
/** No resonance at the edge of the filter, in decibels: a peak there would ring. */
const FLAT = -3;
/** Seconds the ears take to fill or clear: quick, but no click, and a wave passing over does not flicker. */
const EASE = 0.06;
/** How loud the murmur of the water itself is: under a footstep's level, there when all else is quiet. */
const MURMUR = 0.11;
/** The same loudness for the recording, in LUFS. */
const RECORDED = levelFor(-36);
const MURMUR_TOP = 260;

/**
 * What the player hears with their head under water. Everything passes
 * through here on its way to the volume: in the air untouched, under water
 * with only its low notes left, so rain, birds and thunder are a blur. A low
 * murmur of the water itself is heard only there.
 *
 * Only numbers move: the filters are always in the chain, wide open in the
 * air, where a filter set to half the sample rate changes nothing.
 */
export class UnderwaterHearing {
  /** Connect here what is heard through the air. */
  readonly fromAbove: AudioNode;
  /** Connect here what happens in the water: splashes and strokes. */
  readonly inWater: AudioNode;
  private readonly aboveFilters: readonly BiquadFilterNode[];
  private readonly aboveLevel: GainNode;
  private readonly waterFilter: BiquadFilterNode;
  private readonly murmur: GainNode;
  private readonly take: RecordedLoop;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    murmurInto: AudioNode,
    noise: AudioBuffer,
    recorded: RecordedSounds,
  ) {
    const first = this.openFilter();
    const second = this.openFilter();
    this.aboveLevel = context.createGain();
    first.connect(second).connect(this.aboveLevel).connect(into);
    this.aboveFilters = [first, second];
    this.fromAbove = first;
    this.waterFilter = this.openFilter();
    this.waterFilter.connect(into);
    this.inWater = this.waterFilter;

    this.take = recorded.loop("underwater", murmurInto);
    this.murmur = context.createGain();
    this.murmur.gain.value = 0;
    const low = context.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = MURMUR_TOP;
    low.connect(this.murmur).connect(murmurInto);
    loopNoise(context, noise, low);
  }

  /** Every drawn frame: whether the player's eyes are under water. */
  update(under: boolean): void {
    const now = this.context.currentTime;
    const open = this.context.sampleRate / 2;
    for (const filter of this.aboveFilters) {
      filter.frequency.setTargetAtTime(under ? FROM_ABOVE_TOP : open, now, EASE);
    }
    this.aboveLevel.gain.setTargetAtTime(under ? FROM_ABOVE_SHARE : 1, now, EASE);
    this.waterFilter.frequency.setTargetAtTime(under ? IN_WATER_TOP : open, now, EASE);
    this.take.fade(under ? RECORDED : 0, EASE * 2);
    this.murmur.gain.setTargetAtTime(under && !this.take.ready ? MURMUR : 0, now, EASE * 2);
  }

  private openFilter(): BiquadFilterNode {
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = FLAT;
    filter.frequency.value = this.context.sampleRate / 2;
    return filter;
  }
}
