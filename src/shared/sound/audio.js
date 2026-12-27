// Original, brief non-musical effects synthesized locally using Web Audio.
// No media files, audio streaming, requests, or additional subscriptions.
export const SOUND_KEY = 'cutout-sound';
export const SOUND_EVENT = 'cutout-sound-change';
let context;
let fallbackEnabled = true;
export function soundEnabled() {
  try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return fallbackEnabled; }
}
export function setSoundEnabled(enabled) {
  fallbackEnabled = enabled;
  try { localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off'); } catch {}
  try { window.dispatchEvent(new CustomEvent(SOUND_EVENT, { detail: enabled })); } catch {}
}
export function unlockSound() {
  if (!soundEnabled()) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context ??= new Audio();
    if (context.state === 'suspended') context.resume().catch(()=>{});
  } catch {}
}
export function playEffect(kind) {
  if (!soundEnabled() || context?.state !== 'running') return;
  try {
    const audio = context;
    const now = audio.currentTime;
    const specs = {
      cut: [660, 210, .095, .07, 'triangle'],
      elimination: [290, 75, .23, .09, 'triangle'],
      victory: [180, 1050, .34, .075, 'sine'],
    };
    const spec = specs[kind];
    if (!spec) return;
    const [start, end, seconds, volume, type] = spec;
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(start,now);
    oscillator.frequency.exponentialRampToValueAtTime(end,now+seconds);
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(volume,now+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,now+seconds);
    oscillator.connect(gain); gain.connect(audio.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    oscillator.start(now); oscillator.stop(now+seconds+.01);
  } catch { /* sound is optional; gameplay must always continue */ }
}
