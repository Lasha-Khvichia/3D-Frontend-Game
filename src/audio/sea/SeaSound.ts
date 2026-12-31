import { smoothStep } from "../../world/blend";
import { brownNoise, loopNoise, whiteNoise } from "../noiseBuffers";
import { LoopMix } from "../recorded/LoopMix";
import { levelFor } from "../recorded/makeLoop";
import type { RecordedSounds } from "../recorded/RecordedSounds";

/** The sea as it is heard from where the player is. */
export type HeardSea = {
  /** Metres to the water's edge: 0 on it, negative out at sea. */
  readonly away: number;
  /** How far to the right of the way they face it lies, -1 to 1. */
  readonly right: number;
  /** Metres from trough to crest. */
  readonly height: number;
  /** Where the wash is on its way up the beach and down again, in radians. */
  readonly wash: number;
  /** Share of the water near them that is open: ice keeps it quiet. */
  readonly open: number;
};

/** Metres inland a flat calm is heard, and how much further for every metre of wave. */
const CALM_REACH = 80;
const REACH_PER_METRE = 45;
/** Out at sea there is no beach to break on: this much of it is left, this many metres out. */
const OPEN_SHARE = 0.4;
const OPEN_FROM = 60;
/** Loudness on the beach in LUFS: a calm, and a storm's sea. */
const CALM = -34;
const STORM = -22;
/** Metres of wave at which breakers start to be heard over the wash, and at which they are all there is. */
const BREAKS_FROM = 0.8;
const ALL_BREAKERS = 3.5;
/** What brings the made sound to the same loudness as a recording. */
const MADE = 0.56;
const WALL_TOP = 500;
const OPEN_TOP = 14000;

/**
 * Waves on the beach, heard from the side the water is on: a wash that runs up
 * and hisses back, and breakers that roar as the sea rises. Made in code it
 * keeps time with the water's edge as it is drawn (`swashAt`).
 */
export class SeaSound {
  private readonly level: GainNode;
  private readonly wall: BiquadFilterNode;
  private readonly side: StereoPannerNode;
  private readonly made: GainNode;
  private readonly rush: GainNode;
  private readonly hiss: GainNode;
  private readonly roar: GainNode;
  private readonly takes: LoopMix;
  /** How big this wash is against the usual one: no two waves are alike. */
  private size = 1;
  private draining = false;

  constructor(
    private readonly context: BaseAudioContext,
    into: AudioNode,
    recorded: RecordedSounds,
  ) {
    this.level = context.createGain();
    this.level.gain.value = 0;
    this.wall = context.createBiquadFilter();
    this.wall.type = "lowpass";
    this.wall.frequency.value = OPEN_TOP;
    this.side = context.createStereoPanner();
    this.level.connect(this.wall).connect(this.side).connect(into);
    this.takes = new LoopMix(recorded, this.level, ["surf", "breakers"]);
    this.made = context.createGain();
    this.made.connect(this.level);
    const white = whiteNoise(context, 5);
    this.rush = this.layer("bandpass", 750, 0.5, white);
    this.hiss = this.layer("bandpass", 3200, 0.5, white);
    this.roar = this.layer("lowpass", 420, 0.6, brownNoise(context, 9));
  }

  update(sea: HeardSea, indoors: boolean): void {
    const now = this.context.currentTime;
    const { away, height } = sea;
    const reach = CALM_REACH + REACH_PER_METRE * height;
    const near =
      away >= 0
        ? Math.max(0, 1 - away / reach) ** 2
        : 1 - (1 - OPEN_SHARE) * Math.min(1, -away / OPEN_FROM);
    const rough = Math.sqrt(Math.min(1, height / ALL_BREAKERS));
    const loud = near * sea.open * levelFor(CALM + (STORM - CALM) * rough) * (indoors ? 0.35 : 1);
    this.level.gain.setTargetAtTime(loud, now, 0.4);
    // In the water it is all round.
    const right = away > 0 ? sea.right * Math.min(1, away / 8) : 0;
    this.side.pan.setTargetAtTime(right * 0.7, now, 0.2);
    this.wall.frequency.setTargetAtTime(indoors ? WALL_TOP : OPEN_TOP, now, 0.3);
    const breakers = smoothStep(BREAKS_FROM, ALL_BREAKERS, height);
    const made = this.takes.fade(1, { surf: 1 - breakers, breakers }, 1.5);
    this.made.gain.setTargetAtTime(MADE * made, now, 0.3);
    if (made > 0 && near > 0) this.keepTime(sea.wash, breakers, now);
  }

  /** The made sound follows the water: a rush as it climbs the beach, a thin hiss as it drains back. */
  private keepTime(wash: number, breakers: number, now: number): void {
    const climbing = Math.cos(wash);
    if (climbing < 0 && !this.draining) this.size = 0.55 + 0.75 * Math.random();
    this.draining = climbing < 0;
    const up = this.size * Math.max(0, climbing) ** 1.5;
    const down = Math.max(0, -climbing);
    this.rush.gain.setTargetAtTime(0.12 + up * (0.95 + 0.2 * breakers), now, 0.2);
    this.hiss.gain.setTargetAtTime(0.05 + 0.3 * up + 0.22 * down, now, 0.25);
    this.roar.gain.setTargetAtTime(breakers * (0.7 + 0.5 * up), now, 0.5);
  }

  private layer(
    filter: BiquadFilterType,
    frequency: number,
    q: number,
    noise: AudioBuffer,
  ): GainNode {
    const { context } = this;
    const shape = context.createBiquadFilter();
    shape.type = filter;
    shape.frequency.value = frequency;
    shape.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    shape.connect(gain).connect(this.made);
    loopNoise(context, noise, shape);
    return gain;
  }
}
