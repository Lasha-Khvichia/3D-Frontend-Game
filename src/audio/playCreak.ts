/** The two notes a timber or a hinge rings at, and how sharply. */
const RESONANCES = [
  [380, 6],
  [820, 5],
] as const;

/** Wood rubbing on wood: a low buzz, `from` rubs a second, gliding through the timber's two resonances. */
export function playCreak(
  context: BaseAudioContext,
  into: AudioNode,
  at: number,
  length: number,
  from: number,
  loudness: number,
): void {
  const rub = context.createOscillator();
  rub.type = "sawtooth";
  rub.frequency.setValueAtTime(from, at);
  rub.frequency.linearRampToValueAtTime(from * (0.7 + Math.random() * 0.6), at + length);
  const level = context.createGain();
  level.gain.setValueAtTime(0, at);
  level.gain.linearRampToValueAtTime(loudness, at + 0.08);
  level.gain.linearRampToValueAtTime(0, at + length);
  for (const [centre, q] of RESONANCES) {
    const body = context.createBiquadFilter();
    body.type = "bandpass";
    body.frequency.value = centre * (0.8 + Math.random() * 0.4);
    body.Q.value = q;
    rub.connect(body).connect(level);
  }
  level.connect(into);
  rub.start(at);
  rub.stop(at + length + 0.05);
}
