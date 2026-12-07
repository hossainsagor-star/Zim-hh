import { SoundProfileId } from '../types/clock';

export interface SoundOption {
  id: SoundProfileId;
  name: string;
  description: string;
}

export const SOUND_OPTIONS: SoundOption[] = [
  { id: 'dawn_breeze', name: 'Dawn Breeze', description: 'Gentle ascending harmonic chimes' },
  { id: 'crystal_glass', name: 'Crystal Glass', description: 'Crisp iOS-style glass bell tones' },
  { id: 'warm_piano', name: 'Warm Piano', description: 'Soft ambient chord progression' },
  { id: 'digital_beep', name: 'Classic Digital', description: 'Google Clock crisp pulse beep' },
  { id: 'silent_visual', name: 'Visual Pulse Only', description: 'Silent alert with screen flash' },
];

let sharedCtx: AudioContext | null = null;
let loopTimer: number | null = null;
let vibrationTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      sharedCtx = new AudioCtx();
    }
  }
  if (sharedCtx && sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType,
  gainPeak: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, gainPeak), start + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSoundOnce(soundId: SoundProfileId, volumeScale = 1) {
  if (soundId === 'silent_visual') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const vol = Math.min(1, Math.max(0.15, volumeScale));

  switch (soundId) {
    case 'dawn_breeze': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => playTone(ctx, n, i * 0.18, 0.55, 'sine', 0.14 * vol));
      break;
    }
    case 'crystal_glass': {
      playTone(ctx, 880, 0, 0.65, 'triangle', 0.16 * vol);
      playTone(ctx, 1318.5, 0.22, 0.7, 'sine', 0.13 * vol);
      playTone(ctx, 1760, 0.45, 0.75, 'sine', 0.09 * vol);
      break;
    }
    case 'warm_piano': {
      const chord = [261.63, 329.63, 392.0, 493.88];
      chord.forEach((n, i) => playTone(ctx, n, i * 0.06, 0.85, 'triangle', 0.1 * vol));
      break;
    }
    case 'digital_beep': {
      [0, 0.16, 0.32, 0.58, 0.74].forEach((offset) => {
        playTone(ctx, 1046.5, offset, 0.11, 'square', 0.07 * vol);
      });
      break;
    }
  }
}

export function triggerHaptic(pattern: number | number[] = [200, 120, 200]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore environments without vibration hardware
    }
  }
}

export function startLoopingAlert(
  soundId: SoundProfileId,
  vibrate: boolean,
  gradualVolume = true
) {
  stopLoopingAlert();
  let cycle = 0;

  const runCycle = () => {
    cycle += 1;
    const scale = gradualVolume ? Math.min(1, 0.25 + cycle * 0.15) : 0.9;
    playSoundOnce(soundId, scale);
    if (vibrate) {
      triggerHaptic([240, 140, 240]);
    }
  };

  runCycle();
  loopTimer = window.setInterval(runCycle, 1600);
}

export function stopLoopingAlert() {
  if (loopTimer !== null) {
    clearInterval(loopTimer);
    loopTimer = null;
  }
  if (vibrationTimer !== null) {
    clearInterval(vibrationTimer);
    vibrationTimer = null;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}
