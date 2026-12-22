/** Metres from crest to crest. Never changed while playing: a wave that grew longer would jump. */
const LENGTHS = [118, 83, 59, 42, 29, 20, 13, 8.3, 5.1, 3.1] as const;
/** Radians each runs off the wind's own way: the long swell close to it, the chop spread wide. */
const TURNS = [0.1, -0.24, 0.36, -0.12, 0.5, -0.45, 0.2, -0.75, 0.85, -0.3] as const;
export const SEA_WAVES = LENGTHS.length;

const GRAVITY = 9.81;
/** Height over length of the waves carrying the most of the sea: a young, steep storm sea. */
const STEEPNESS = 0.055;
/** How far the crests lean together, 0 round to 1 a cusp. Past 1 they would fold through themselves. */
const SHARPNESS = 0.8;

/** One of the waves the sea is made of. */
export type SeaWave = {
  readonly length: number;
  /** Radians a metre, and radians a second: long waves run faster, as on real deep water. */
  readonly perMetre: number;
  readonly perSecond: number;
  readonly turn: number;
  /** Metres from still water to its crest. */
  height: number;
};

export function createWaves(): SeaWave[] {
  return LENGTHS.map((length, i) => {
    const perMetre = (2 * Math.PI) / length;
    return {
      length,
      perMetre,
      perSecond: Math.sqrt(GRAVITY * perMetre),
      turn: TURNS[i]!,
      height: 0,
    };
  });
}

/**
 * Shares a sea `significant` metres high among its waves, as real wind does
 * (the Pierson-Moskowitz spectrum): a light breeze raises only short chop,
 * and a storm raises waves over a hundred metres long under it.
 *
 * Answers how much of its height each crest may lean by before one folds.
 */
export function shareSea(waves: readonly SeaWave[], significant: number): number {
  const longest = LENGTHS[0];
  const shortest = LENGTHS[SEA_WAVES - 1]!;
  const peak = Math.min(longest, Math.max(shortest, significant / STEEPNESS));
  let energy = 0;
  for (const wave of waves) {
    const quartic = (wave.length / peak) ** 2;
    wave.height = Math.sqrt(quartic * Math.exp(-1.25 * quartic));
    energy += (wave.height * wave.height) / 2;
  }
  // By definition the significant height is four times the surface's own spread.
  const scale = significant / 4 / Math.sqrt(energy);
  let slope = 0;
  for (const wave of waves) {
    wave.height *= scale;
    slope += wave.height * wave.perMetre;
  }
  return Math.min(1, SHARPNESS / Math.max(slope, 1e-6));
}
