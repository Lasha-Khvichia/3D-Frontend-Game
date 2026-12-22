/** An animal's call: a rough buzz in the throat, shaped by the mouth. */
export type Call = {
  /** Its pitch as it starts, at its highest, and as it ends. */
  readonly from: number;
  readonly top: number;
  readonly to: number;
  readonly lasts: number;
  /** Flutters a second in the throat, and how deep they cut: what makes it an animal and not a horn. */
  readonly rough: number;
  readonly deep: number;
  /** What the mouth lets through: notes, how sharply, and how much of each. */
  readonly mouth: readonly (readonly [note: number, q: number, share: number])[];
  /** The most of them in a row. */
  readonly most: number;
};

/** Seconds from one call in a row to the next. */
const APART = 0.12;

/** Plays one call, or a few in a row. */
export function playCall(
  context: BaseAudioContext,
  into: AudioNode,
  at: number,
  call: Call,
  pitch: number,
  level: number,
): void {
  const times = 1 + Math.floor(Math.random() * call.most);
  let start = at;
  for (let time = 0; time < times; time += 1) {
    const lasts = call.lasts * (0.8 + Math.random() * 0.4);
    playOne(context, into, start, call, pitch * (0.93 + Math.random() * 0.14), level, lasts);
    start += lasts + APART * (0.6 + Math.random());
  }
}

function playOne(
  context: BaseAudioContext,
  into: AudioNode,
  at: number,
  call: Call,
  pitch: number,
  level: number,
  lasts: number,
): void {
  const end = at + lasts;
  const throat = context.createOscillator();
  throat.type = "sawtooth";
  throat.frequency.setValueAtTime(call.from * pitch, at);
  throat.frequency.exponentialRampToValueAtTime(call.top * pitch, at + lasts * 0.3);
  throat.frequency.exponentialRampToValueAtTime(call.to * pitch, end);
  const rough = context.createGain();
  rough.gain.value = 1 - call.deep / 2;
  const flutter = context.createOscillator();
  flutter.type = "triangle";
  flutter.frequency.value = call.rough * (0.85 + Math.random() * 0.3);
  const depth = context.createGain();
  depth.gain.value = call.deep / 2;
  flutter.connect(depth).connect(rough.gain);
  const out = context.createGain();
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(level, at + lasts * 0.15);
  out.gain.setValueAtTime(level, at + lasts * 0.5);
  out.gain.linearRampToValueAtTime(0, end);
  throat.connect(rough);
  for (const [note, q, share] of call.mouth) {
    const shape = context.createBiquadFilter();
    shape.type = "bandpass";
    shape.frequency.value = note * pitch;
    shape.Q.value = q;
    const part = context.createGain();
    part.gain.value = share;
    rough.connect(shape).connect(part).connect(out);
  }
  out.connect(into);
  for (const source of [throat, flutter]) {
    source.start(at);
    source.stop(end + 0.02);
  }
}
