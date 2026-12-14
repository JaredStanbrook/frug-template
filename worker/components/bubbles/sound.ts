// The pop: a quick upward chirp and a click of noise, made on the spot with
// Web Audio, so there is no sound file to download. Smaller bubbles pop
// higher. Only ever started by a tap or click, which browsers require.

let audio: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export function playPop(radius: number) {
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    const t = audio.currentTime;
    const base = 950 - Math.min(radius, 90) * 6 + Math.random() * 140;

    const osc = audio.createOscillator();
    const tone = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 2.4, t + 0.03);
    osc.frequency.exponentialRampToValueAtTime(base * 0.7, t + 0.12);
    tone.gain.setValueAtTime(0.0001, t);
    tone.gain.exponentialRampToValueAtTime(0.18, t + 0.005);
    tone.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    osc.connect(tone).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.14);

    if (!noise) {
      noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.03), audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++)
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const click = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const level = audio.createGain();
    click.buffer = noise;
    filter.type = "highpass";
    filter.frequency.value = 2200;
    level.gain.value = 0.12;
    click.connect(filter).connect(level).connect(audio.destination);
    click.start(t);
  } catch {
    // No Web Audio (or it refused): the pop is silent, nothing else changes.
  }
}
