import { playHit, playTone } from "../footsteps/playHit";
import { playCreak } from "../playCreak";
import type { RecordedSounds } from "../recorded/RecordedSounds";
import { DEED_RECIPES, type Deed, type DeedRecipe } from "./deedRecipes";
import { playCall } from "./playCall";

/** Where a deed is heard from: metres off, and how far to the right, -1 to 1. */
export type HeardFrom = { readonly away: number; readonly right: number };

/** At arm's length, in front: what the player's own hands do. */
export const AT_HAND: HeardFrom = { away: 0, right: 0 };

/** About the loudness `RecordedSounds` brings a single sound to, in LUFS: for one not measured yet. */
const RECORDED_AT = -20;

/**
 * Doors, tools, blades, thrown snow and boars: whatever is done once and
 * heard once. Each plays its recording, or is made from its recipe
 * (`deedRecipes.ts`), never twice alike, fainter the further off it is.
 */
export class DeedSound {
  constructor(
    private readonly context: BaseAudioContext,
    private readonly noise: AudioBuffer,
    private readonly recorded: RecordedSounds,
  ) {}

  /** `strength` is 0 to 1: a wary grunt, or a boar's last cry. */
  play(what: Deed, strength: number, from: HeardFrom, into: AudioNode): void {
    const recipe = DEED_RECIPES[what];
    const near = 1 - from.away / recipe.reach;
    if (near <= 0) return;
    const { context, recorded } = this;
    const at = context.currentTime + 0.005;
    const level = near * near * (0.35 + 0.65 * strength);
    const pitch = 0.93 + Math.random() * 0.14;
    const side = context.createStereoPanner();
    side.pan.value = from.right * 0.7;
    side.connect(into);
    if (recorded.has(what)) {
      const share = recipe.recorded ?? 10 ** ((recipe.loud - RECORDED_AT) / 20);
      recorded.play(what, side, at, level * share, pitch);
    } else this.make(recipe, side, at, pitch, level * recipe.made);
  }

  private make(
    recipe: DeedRecipe,
    into: AudioNode,
    at: number,
    pitch: number,
    level: number,
  ): void {
    const { context, noise } = this;
    const { hits = [], tones = [], grains, creak, call } = recipe;
    for (const hit of hits) playHit(context, into, noise, at, hit, pitch, level);
    for (const tone of tones) playTone(context, into, at + tone.delay, tone, pitch, level);
    for (let grain = 0; grains && grain < grains.count; grain += 1) {
      const when = at + Math.random() * grains.over;
      const high = pitch * (0.6 + Math.random() * 0.9);
      playHit(context, into, noise, when, grains.hit, high, level * Math.random());
    }
    if (creak) {
      const rubs = creak.from * (0.8 + Math.random() * 0.4);
      playCreak(context, into, at + 0.04, creak.lasts, rubs, creak.share * level);
    }
    if (call) playCall(context, into, at, call, pitch, level);
  }
}
