/**
 * Playback. iPhones only let sound start from a tap, so nothing is built until
 * the first one. Each cue is also sent as a `sawdust:cue` window event.
 */
import { RATE, render, type Sample } from './samples';

export type Cue = 'whistle' | 'drumroll' | 'cymbal' | 'canvas' | 'parade';
export type Loop = 'calliope' | 'murmur' | 'rails';

const KEY = 'sawdust.sound';

export interface SoundPrefs {
  muted: boolean;
  /** 0 to 1. */
  volume: number;
}

function read(): SoundPrefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<SoundPrefs>;
    const volume = typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1 ? saved.volume : 0.6;
    return { muted: saved.muted === true, volume };
  } catch {
    return { muted: false, volume: 0.6 };
  }
}

export const prefs: SoundPrefs = read();

let context: AudioContext | null = null;
let master: GainNode | null = null;
const buffers = new Map<Sample, AudioBuffer>();
const loops = new Map<Loop, { gain: GainNode; level: number }>();

export function setPrefs(change: Partial<SoundPrefs>): void {
  Object.assign(prefs, change);
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Private browsing: the choice lasts for this visit.
  }
  if (master) master.gain.value = prefs.volume;
  if (prefs.muted) void context?.suspend();
  else unlock();
}

function bufferOf(audio: AudioContext, name: Sample): AudioBuffer {
  let buffer = buffers.get(name);
  if (!buffer) {
    const data = render(name);
    buffer = audio.createBuffer(1, data.length, RATE);
    buffer.getChannelData(0).set(data);
    buffers.set(name, buffer);
  }
  return buffer;
}

/** Call from a tap. Safe to call again whenever the phone has interrupted sound. */
export function unlock(): void {
  if (prefs.muted || document.hidden) return;
  try {
    if (!context) {
      // "ambient" obeys the ring/silent switch and lets the player's music run on.
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'ambient';
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = prefs.volume;
      master.connect(context.destination);
      const tick = context.createBufferSource();
      tick.buffer = context.createBuffer(1, 1, RATE);
      tick.connect(context.destination);
      tick.start();
    }
    if (context.state !== 'running') void context.resume();
  } catch {
    context = null;
  }
}

/** Listens for the taps that may start or restart sound, and rests it in the background. */
export function installSound(): void {
  for (const type of ['pointerup', 'touchend', 'keydown']) window.addEventListener(type, unlock, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context?.suspend();
    else unlock();
  });
}

function play(name: Sample, level: number): void {
  if (!context || !master || prefs.muted) return;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = bufferOf(context, name);
  gain.gain.value = level;
  source.connect(gain).connect(master);
  source.start();
}

export function cue(name: Cue): void {
  window.dispatchEvent(new CustomEvent('sawdust:cue', { detail: name }));
  try {
    if (name === 'parade') {
      play('drumroll', 0.6);
      play('cymbal', 0.5);
    } else play(name, name === 'whistle' ? 0.35 : name === 'canvas' ? 0.3 : 0.4);
  } catch {
    // No sound on this device; the show still plays.
  }
}

/** Sets how loud a loop should be; it fades there and costs nothing to repeat. */
export function setLoop(name: Loop, level: number): void {
  if (!context || !master || prefs.muted || context.state !== 'running') return;
  let loop = loops.get(name);
  if (!loop) {
    if (level <= 0) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = bufferOf(context, name);
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(master);
    source.start();
    loop = { gain, level: 0 };
    loops.set(name, loop);
  }
  if (Math.abs(loop.level - level) < 0.01) return;
  loop.level = level;
  loop.gain.gain.setTargetAtTime(level, context.currentTime, 0.4);
}
