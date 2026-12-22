/** Every loop is brought to this loudness, in LUFS, so one level means one thing for all of them. */
export const LOOP_LUFS = -23;
/** Seconds of the take's end laid over its beginning, so no seam is heard. */
const OVERLAP = 0.6;
/** Quieter than this at either end is not part of the sound: an MP3 is padded with silence. */
const SILENCE = 0.0008;
/** Seconds in the middle of the take its loudness is measured over. */
const MEASURED = 8;

/** The level that plays a loop at this many LUFS. */
export const levelFor = (lufs: number): number => 10 ** ((lufs - LOOP_LUFS) / 20);

/**
 * A take made ready to go round for ever: the silence at its ends cut off,
 * its end faded into its beginning, and its loudness brought to `LOOP_LUFS`.
 */
export async function makeLoop(context: BaseAudioContext, take: AudioBuffer): Promise<AudioBuffer> {
  const gain = 10 ** ((LOOP_LUFS - (await loudnessOf(take))) / 20);
  const [first, last] = soundingPart(take.getChannelData(0));
  const overlap = Math.min(Math.round(OVERLAP * take.sampleRate), (last - first) >> 2);
  const length = Math.max(1, last - first - overlap);
  const loop = context.createBuffer(take.numberOfChannels, length, take.sampleRate);
  for (let channel = 0; channel < take.numberOfChannels; channel += 1) {
    const from = take.getChannelData(channel);
    const to = loop.getChannelData(channel);
    for (let i = 0; i < length; i += 1) {
      if (i >= overlap) {
        to[i] = from[first + i]! * gain;
        continue;
      }
      // Equal power: two unlike stretches of noise dip in the middle otherwise.
      const turn = (i / overlap) * (Math.PI / 2);
      const ending = from[first + length + i]! * Math.cos(turn);
      to[i] = (from[first + i]! * Math.sin(turn) + ending) * gain;
    }
  }
  return loop;
}

/** The first and last samples that are not silence. */
function soundingPart(samples: Float32Array): [number, number] {
  let first = 0;
  let last = samples.length;
  while (first < last && Math.abs(samples[first]!) < SILENCE) first += 1;
  while (last > first && Math.abs(samples[last - 1]!) < SILENCE) last -= 1;
  return [first, last];
}

/** LUFS, as broadcast audio is measured: weighted for the ear, then averaged. */
async function loudnessOf(take: AudioBuffer): Promise<number> {
  const seconds = Math.min(MEASURED, take.duration);
  const { numberOfChannels, sampleRate } = take;
  const ear = new OfflineAudioContext(numberOfChannels, seconds * sampleRate, sampleRate);
  const head = ear.createBiquadFilter();
  head.type = "highshelf";
  head.frequency.value = 1682;
  head.gain.value = 4;
  const lows = ear.createBiquadFilter();
  lows.type = "highpass";
  lows.frequency.value = 38;
  lows.Q.value = -6;
  const source = ear.createBufferSource();
  source.buffer = take;
  source.connect(head).connect(lows).connect(ear.destination);
  source.start(0, (take.duration - seconds) / 2);
  const heard = await ear.startRendering();
  let power = 0;
  for (let channel = 0; channel < numberOfChannels; channel += 1) {
    const samples = heard.getChannelData(channel);
    for (let i = 0; i < samples.length; i += 1) power += samples[i]! ** 2;
  }
  // One channel is played by two speakers, so it counts twice.
  const speakers = numberOfChannels === 1 ? 2 : 1;
  return -0.691 + 10 * Math.log10((power * speakers) / heard.length + 1e-12);
}
