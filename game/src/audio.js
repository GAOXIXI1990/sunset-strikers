// All sound is synthesised with WebAudio at run time — no audio files.
// A kick is a short filtered thump, the whistle is two square-wave blasts,
// and a goal is a swell of filtered noise from the crowd.

export function createAudio() {
  let context = null;
  let crowdGain = null;
  let crowdNodes = null;

  /** Create the AudioContext on the first user gesture; browsers block it before then. */
  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return context;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
    return context;
  }

  /** The thump of a boot on the ball. Louder for a shot than for a pass. */
  function playKick(hard) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(hard ? 150 : 110, now);
    oscillator.frequency.exponentialRampToValueAtTime(45, now + 0.12);
    gain.gain.setValueAtTime(hard ? 0.5 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.15);
  }

  /** A referee whistle: `blasts` short peeps, each `length` seconds long. */
  function playWhistle(blasts, length) {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let blast = 0; blast < blasts; blast += 1) {
      const start = now + blast * (length + 0.12);
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'square';
      oscillator.frequency.setValueAtTime(2350, start);
      oscillator.frequency.setValueAtTime(2100, start + length * 0.5);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.12, start + length - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + length + 0.02);
    }
  }

  /** The crowd roars after a goal: filtered noise swelling up, then fading. */
  function playCheer() {
    const ctx = ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = 2.4;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.35, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(now);
    source.stop(now + duration);
  }

  /** A soft looped murmur under play, so the stands feel alive. */
  function startCrowdMurmur() {
    const ctx = ensureContext();
    if (!ctx || crowdNodes) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.035;
    source.connect(filter).connect(crowdGain).connect(ctx.destination);
    source.start();
    crowdNodes = { source };
  }

  /** The murmur rises while the crowd celebrates a goal. */
  function setCrowdExcited(excited) {
    if (crowdGain) crowdGain.gain.value = excited ? 0.12 : 0.035;
  }

  return { ensureContext, playKick, playWhistle, playCheer, startCrowdMurmur, setCrowdExcited };
}
