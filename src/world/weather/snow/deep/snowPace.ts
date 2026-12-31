/**
 * Metres of loose snow over the feet, and the share of normal speed a body
 * keeps in it. The shape is a measured one: at 10, 20, 30 and 40 cm a walker
 * spends 2.3, 3.3, 9 and 13 times what a cleared road costs (Heinonen and
 * others, 1959), and at 35 cm everybody tested gave up in the end (Pandolf and
 * others, 1976). The game is kinder in between. Up to the hips there is no
 * going on.
 */
const PACES = [
  [0.06, 1],
  [0.1, 0.92],
  [0.2, 0.72],
  [0.3, 0.5],
  [0.4, 0.32],
  [0.55, 0.16],
  [0.7, 0.07],
  [0.85, 0],
] as const;
/** Metres ahead of the body's middle the snow is felt: past the way it has already cleared. */
export const FELT_AT = [0.55, 0.95] as const;

/** The share of normal speed left with this much loose snow over the feet: 0 where nobody gets through. */
export function paceIn(loose: number): number {
  let [depth, pace] = PACES[0] as readonly [number, number];
  if (loose <= depth) return pace;
  for (const [deeper, slower] of PACES) {
    if (loose < deeper) return pace + ((slower - pace) * (loose - depth)) / (deeper - depth);
    [depth, pace] = [deeper, slower];
  }
  return pace;
}
