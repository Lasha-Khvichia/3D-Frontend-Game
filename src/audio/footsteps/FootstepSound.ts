import type { Underfoot } from "../../world/GroundSurfaces";
import type { Stride } from "../../player/StrideTracker";
import type { RecordedSounds } from "../recorded/RecordedSounds";
import { playHit, playTone } from "./playHit";
import { CRUNCH_GRAIN, SQUELCH, STEP_RECIPES, THUD } from "./stepRecipes";

/** How loud the hardest ordinary step is. */
const LOUDEST = 0.4;
/** What brings a recorded step to the level of the made ones. */
const RECORDED = 0.6;
/** Seconds the grains of a crunch are spread over. */
const CRUNCH_SECONDS = 0.12;

/**
 * Footsteps: a recorded one where the ground underfoot has a take
 * (`RecordedSounds`), and otherwise the recipe for it, made in code
 * (`stepRecipes.ts`). Never twice alike — a little higher or lower, louder or
 * softer, and from the left foot then the right.
 */
export class FootstepSound {
  private rightFoot = false;

  constructor(
    private readonly context: BaseAudioContext,
    private readonly into: AudioNode,
    private readonly noise: AudioBuffer,
    private readonly recorded: RecordedSounds,
  ) {}

  play(underfoot: Readonly<Underfoot>, stride: Stride): void {
    const { context, noise } = this;
    const at = context.currentTime + 0.005;
    const landing = stride.kind === "land";
    this.rightFoot = !this.rightFoot;
    const side = context.createStereoPanner();
    side.pan.value = this.rightFoot ? 0.12 : -0.12;
    side.connect(this.into);
    const firm = underfoot.packed ? 0.85 : 1;
    const level =
      LOUDEST * stride.strength * firm * (landing ? 1.5 : 1) * (0.8 + Math.random() * 0.4);
    const pitch = (0.85 + Math.random() * 0.3) * (landing ? 0.8 : 1);
    const soft = underfoot.surface === "grass" || underfoot.surface === "dirt";
    const soaked = underfoot.wet && soft;
    const mud = soaked && this.recorded.has("mud");
    const what = mud ? "mud" : underfoot.surface;
    if (this.recorded.has(what)) this.recorded.play(what, side, at, level * RECORDED, pitch);
    else this.make(side, underfoot, at, pitch, level);
    if (soaked && !mud) playHit(context, side, noise, at, SQUELCH, pitch, level);
    if (landing) playTone(context, side, at, THUD, 1, level);
  }

  /** The step made in code: its bursts and knocks, and a crunch of tiny grains. */
  private make(
    side: AudioNode,
    underfoot: Readonly<Underfoot>,
    at: number,
    pitch: number,
    level: number,
  ): void {
    const { context, noise } = this;
    const recipe = STEP_RECIPES[underfoot.surface];
    for (const hit of recipe.hits) playHit(context, side, noise, at, hit, pitch, level);
    for (const tone of recipe.tones) playTone(context, side, at, tone, pitch, level);
    const grains = underfoot.packed ? Math.ceil(recipe.grains / 2) : recipe.grains;
    for (let grain = 0; grain < grains; grain += 1) {
      const when = at + Math.random() * CRUNCH_SECONDS;
      playHit(
        context,
        side,
        noise,
        when,
        CRUNCH_GRAIN,
        pitch * (0.8 + Math.random() * 0.4),
        level * Math.random(),
      );
    }
  }
}
