import { useEffect, useRef, useState } from 'react';
import type { GameEvent } from './events';

// ============================================================================
// Tiny WebAudio synth for tabletop sound effects (no audio assets needed).
// ============================================================================

export type Sfx =
  | 'dice'
  | 'card'
  | 'step'
  | 'flip'
  | 'hit'
  | 'explosion'
  | 'caps'
  | 'rad'
  | 'turn'
  | 'click'
  | 'success'
  | 'fail'
  | 'heal'
  | 'teleport';

const STORAGE_KEY = 'vault_tec_hub_muted_v1';
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = (() => {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
})();
const muteListeners = new Set<(m: boolean) => void>();

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

// Browsers only start audio after a gesture.
if (typeof window !== 'undefined') {
  const unlock = () => {
    audio();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(ac: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function env(ac: AudioContext, t: number, attack: number, decay: number, peak: number): GainNode {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(master!);
  return g;
}

function noise(ac: AudioContext, t: number, dur: number, filter: BiquadFilterType, freq: number, peak: number, q = 1, sweepTo?: number) {
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer(ac);
  const f = ac.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  src.connect(f);
  f.connect(env(ac, t, 0.005, dur, peak));
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur + 0.05);
}

function tone(ac: AudioContext, t: number, type: OscillatorType, freq: number, dur: number, peak: number, slideTo?: number) {
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  o.connect(env(ac, t, 0.008, dur, peak));
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function playSfx(name: Sfx): void {
  if (muted) return;
  const ac = audio();
  if (!ac || !master) return;
  const t = ac.currentTime + 0.01;
  switch (name) {
    case 'dice':
      for (let i = 0; i < 7; i++) {
        const dt = t + i * (0.045 + Math.random() * 0.05);
        noise(ac, dt, 0.035, 'bandpass', 2200 + Math.random() * 1800, 0.5, 6);
        tone(ac, dt, 'triangle', 900 + Math.random() * 600, 0.03, 0.06);
      }
      break;
    case 'card':
      noise(ac, t, 0.16, 'highpass', 1800, 0.3, 0.7, 5000);
      break;
    case 'step':
      tone(ac, t, 'sine', 140, 0.12, 0.35, 70);
      noise(ac, t, 0.06, 'lowpass', 900, 0.18);
      break;
    case 'flip':
      noise(ac, t, 0.28, 'bandpass', 600, 0.28, 0.8, 2400);
      tone(ac, t + 0.3, 'sine', 120, 0.14, 0.4, 60);
      noise(ac, t + 0.3, 0.08, 'lowpass', 700, 0.25);
      break;
    case 'hit':
      noise(ac, t, 0.18, 'lowpass', 1800, 0.55, 1, 300);
      tone(ac, t, 'square', 180, 0.12, 0.08, 60);
      break;
    case 'explosion':
      noise(ac, t, 1.1, 'lowpass', 1400, 0.85, 0.8, 60);
      tone(ac, t, 'sine', 90, 0.8, 0.5, 30);
      break;
    case 'caps':
      [0, 0.07, 0.15].forEach((d, i) => tone(ac, t + d, 'triangle', 1900 + i * 340, 0.12, 0.12));
      noise(ac, t, 0.05, 'highpass', 5000, 0.08);
      break;
    case 'rad':
      for (let i = 0; i < 14; i++) noise(ac, t + Math.random() * 0.6, 0.008, 'highpass', 3000, 0.45);
      break;
    case 'turn':
      tone(ac, t, 'triangle', 523, 0.22, 0.18);
      tone(ac, t + 0.14, 'triangle', 784, 0.32, 0.18);
      break;
    case 'click':
      tone(ac, t, 'square', 1200, 0.025, 0.05);
      break;
    case 'success':
      [523, 659, 784, 1046].forEach((f, i) => tone(ac, t + i * 0.08, 'triangle', f, 0.25, 0.14));
      break;
    case 'fail':
      tone(ac, t, 'sawtooth', 220, 0.35, 0.1, 110);
      tone(ac, t + 0.18, 'sawtooth', 165, 0.4, 0.08, 80);
      break;
    case 'heal':
      tone(ac, t, 'sine', 440, 0.3, 0.12, 880);
      break;
    case 'teleport':
      tone(ac, t, 'sine', 300, 0.5, 0.14, 1600);
      noise(ac, t, 0.5, 'bandpass', 800, 0.1, 2, 4000);
      break;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem(STORAGE_KEY, m ? '1' : '0');
  } catch {
    // ignore
  }
  muteListeners.forEach((fn) => fn(m));
}

export function useMuted(): [boolean, (m: boolean) => void] {
  const [m, setM] = useState(muted);
  useEffect(() => {
    muteListeners.add(setM);
    return () => {
      muteListeners.delete(setM);
    };
  }, []);
  return [m, setMuted];
}

/** Plays the matching sound for each new game event. */
export function useEventSounds(events: GameEvent[], myPlayerId: string | null): void {
  const seen = useRef<Set<number>>(new Set());
  useEffect(() => {
    const played = new Set<Sfx>();
    const play = (s: Sfx, delay = 0) => {
      if (played.has(s)) return;
      played.add(s);
      if (delay) setTimeout(() => playSfx(s), delay);
      else playSfx(s);
    };
    for (const ev of events) {
      if (seen.current.has(ev.id)) continue;
      seen.current.add(ev.id);
      switch (ev.type) {
        case 'moved':
          play(ev.teleport ? 'teleport' : 'step', ev.teleport ? 0 : 380);
          break;
        case 'revealed':
          play('flip');
          break;
        case 'enemyDefeated':
          play('explosion');
          break;
        case 'enemyHit':
          play('hit');
          break;
        case 'hp':
          play(ev.delta < 0 ? 'hit' : 'heal');
          break;
        case 'rad':
          if (ev.delta > 0) play('rad', 150);
          break;
        case 'caps':
          if (ev.delta > 0) play('caps');
          break;
        case 'loot':
          if (ev.delta > 0) play('card');
          break;
        case 'turn':
          if (ev.playerId === myPlayerId) play('turn');
          else play('card');
          break;
        case 'diceRolled':
          play('dice');
          break;
        case 'encounterStart':
        case 'combatStart':
          play('card');
          break;
        case 'encounterResolved':
          play(ev.success ? 'success' : 'fail', 200);
          break;
        case 'combatEnd':
          play(ev.defeated ? 'success' : 'fail', 300);
          break;
        case 'gameOver':
          play(ev.victory ? 'success' : 'fail');
          break;
        default:
          break;
      }
    }
  }, [events, myPlayerId]);
}
