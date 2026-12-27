// Original, short, low-volume non-musical sound effects. A noise texture
// passed through a moving band-pass filter makes a soft swish rather than
// an electronic beep. Everything is synthesized locally with Web Audio;
// no media files, network requests, streaming or subscriptions.
export const SOUND_KEY = 'cutout-sound';
export const SOUND_EVENT = 'cutout-sound-change';

// [delay, duration, filter start/end Hz, Q, peak level, attack seconds].
// Cut is a light paper-like swish; life loss a low muted brush; knockout a
// longer falling rustle; victory two gently rising airy swells.
export const EFFECT_LAYERS = Object.freeze({
  cut: [[0, .16, 1550, 470, .65, .10, .028]],
  'life-loss': [[0, .22, 640, 220, .68, .14, .035]],
  elimination: [[0, .35, 760, 145, .6, .15, .05], [.07, .28, 320, 100, .65, .055, .045]],
  victory: [[0, .38, 410, 1600, .58, .10, .065], [.12, .36, 780, 2400, .58, .072, .065]],
});

let context;
let master;
let noise;
let pendingResume;
let fallbackEnabled = true;
let lastRequest = 0;
export function soundEnabled() {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return fallbackEnabled; }
}

function setMasterLevel(enabled) {
  if (!context || !master || context.state === 'closed') return;
  try {
    // A tiny ramp avoids a click if the toggle is used mid-effect.
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(enabled ? 1 : 0, now, .008);
  } catch {}
}

export function setSoundEnabled(enabled) {
  fallbackEnabled = Boolean(enabled);
  try { localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off'); } catch {}
  setMasterLevel(enabled);
  if (!enabled) lastRequest++;
  try { window.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: enabled })); } catch {}
}

function makeNoise(audio) {
  const frames = Math.ceil(audio.sampleRate * .5);
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const data = buffer.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    smooth = smooth * .72 + white * .28;
    // A blend of filtered and white noise removes harsh high frequencies
    // while leaving enough texture for the filter sweep to sound airy.
    data[i] = smooth * .72 + white * .28;
  }
  return buffer;
}

function ensureAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  // Mobile browsers can close a context while the tab is in the background.
  if (!context || context.state === 'closed') {
    const fresh = new Audio();
    const gain = fresh.createGain();
    gain.gain.value = soundEnabled() ? 1 : 0;
    gain.connect(fresh.destination);
    context = fresh;
    master = gain;
    noise = null;
    pendingResume = null;
  }
  return context;
}

function resumeAudio(audio) {
  if (audio.state === 'running') return Promise.resolve(true);
  if (audio.state === 'closed') return Promise.resolve(false);
  if (pendingResume?.audio === audio) return pendingResume.promise;
  try {
    // Includes Safari's interrupted state. Call resume synchronously in
    // unlockSound so the transient browser user activation is preserved.
    const promise = Promise.resolve(audio.resume())
      .then(() => audio.state === 'running', () => false)
      .finally(() => { if (pendingResume?.audio === audio) pendingResume = null; });
    pendingResume = {audio, promise};
    return promise;
  } catch { return Promise.resolve(false); }
}

export function unlockSound() {
  if (!soundEnabled()) return;
  try {
    const audio = ensureAudio();
    if (!audio) return;
    setMasterLevel(true);
    return resumeAudio(audio);
  } catch {}
}

// Resume an already gesture-unlocked context on return from a background tab.
// This intentionally never creates a context or generates an effect itself.
export function recoverSound() {
  if (!context || !soundEnabled()) return;
  if (context.state !== 'closed') return resumeAudio(context);
}

function swish(audio, destination, buffer, baseTime, spec) {
  const [delay, duration, start, end, q, peak, attack] = spec;
  const t = baseTime + delay;
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();

  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(start, t);
  filter.frequency.exponentialRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(.00001, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(.00001, t + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
  source.start(t);
  source.stop(t + duration + .005);
}

function renderEffect(kind, audio) {
  if (!soundEnabled() || audio !== context || audio.state !== 'running') return;
  try {
    // LocalStorage changes originating in another tab should also unmute
    // this tab if its cached master gain was previously at zero.
    setMasterLevel(true);
    noise ??= makeNoise(audio);
    const now = audio.currentTime + .005;
    for (const layer of EFFECT_LAYERS[kind]) swish(audio, master, noise, now, layer);
  } catch { /* audio is optional; gameplay always continues */ }
}

export function playEffect(kind) {
  if (!EFFECT_LAYERS[kind] || !soundEnabled() || !context) return;
  const audio = context;
  const request = ++lastRequest;
  if (audio.state === 'running') return renderEffect(kind, audio);
  // Retry resume after a browser suspension, but don't play a delayed sound
  // after returning to the game minutes later or after a new event arrives.
  const requestedAt = Date.now();
  if (audio.state !== 'closed') resumeAudio(audio).then(running => {
    if (running && request === lastRequest && Date.now() - requestedAt < 350)
      renderEffect(kind, audio);
  });
}
