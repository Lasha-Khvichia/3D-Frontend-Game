/** The notes old timber rings at when it is struck: how high, how sharply, and how loud. */
const RINGS = [
  [290, 5, 1],
  [720, 6, 0.75],
  [1650, 4, 0.5],
] as const;
/** Seconds one tick lasts: the wood sticks, slips, and is quiet again. */
const TICK = 0.0025;
/** How much ticks differ in strength, and how unevenly they follow each other. */
const UNEVEN = 0.55;

/**
 * Wood rubbing on wood: it sticks and slips, so a creak is a run of separate
 * ticks, each ringing in the timber, quick at first and slower as it comes to
 * rest. `quickest` is ticks a second at the start: past about 25 they run
 * together into a buzz, which sounds like no wood at all.
 */
export function playCreak(
  context: BaseAudioContext,
  into: AudioNode,
  at: number,
  length: number,
  quickest: number,
  loudness: number,
): void {
  const source = context.createBufferSource();
  source.buffer = createTicks(context, length, quickest);
  const level = context.createGain();
  level.gain.value = loudness;
  for (const [centre, q, share] of RINGS) {
    const ring = context.createBiquadFilter();
    ring.type = "bandpass";
    ring.frequency.value = centre * (0.85 + Math.random() * 0.3);
    ring.Q.value = q;
    const part = context.createGain();
    part.gain.value = share;
    source.connect(ring).connect(part).connect(level);
  }
  level.connect(into);
  source.start(at);
}

/** The ticks alone, with a little quiet after them for the last one to ring in. */
function createTicks(context: BaseAudioContext, length: number, quickest: number): AudioBuffer {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil((length + 0.15) * rate), rate);
  const samples = buffer.getChannelData(0);
  const tick = Math.round(TICK * rate);
  let when = 0;
  while (when < length) {
    const along = when / length;
    const strength = (1 - 0.7 * along) * (1 - UNEVEN * Math.random());
    const start = Math.round(when * rate);
    for (let i = 0; i < tick; i += 1) {
      samples[start + i] = strength * (Math.random() * 2 - 1) * (1 - i / tick);
    }
    const pace = quickest * (1 - 0.65 * along);
    when += (1 + UNEVEN * (Math.random() * 2 - 1)) / pace;
  }
  return buffer;
}
