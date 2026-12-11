/**
 * Lightweight Web Audio API synthesizer for tactile puzzle feedback.
 * Zero external audio assets required; works completely offline.
 */

let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  volume = 0.08,
  delaySec = 0
): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

const PENTATONIC = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];

export const soundFx = {
  step(enabled: boolean, pathLength: number) {
    if (!enabled) return;
    const base = 310 + Math.min(220, pathLength * 6);
    playTone(base, 0.055, 'triangle', 0.05);
  },

  undo(enabled: boolean) {
    if (!enabled) return;
    playTone(260, 0.05, 'sine', 0.04);
  },

  checkpoint(enabled: boolean, checkpointNum: number) {
    if (!enabled) return;
    const idx = Math.max(0, Math.min(PENTATONIC.length - 1, checkpointNum - 1));
    playTone(PENTATONIC[idx], 0.14, 'sine', 0.09);
  },

  invalid(enabled: boolean) {
    if (!enabled) return;
    playTone(155, 0.1, 'sawtooth', 0.04);
  },

  win(enabled: boolean) {
    if (!enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      playTone(freq, 0.28, 'sine', 0.08, idx * 0.075);
    });
  },
};
