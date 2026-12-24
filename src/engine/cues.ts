/**
 * Sound and event hooks. Each cue is also sent as a `sawdust:cue` window event,
 * so recorded audio can be attached later. Until then the whistle is synthesized.
 */
export type Cue = 'whistle';

let audio: AudioContext | null = null;

/** A three-note steam chime. iPhones only allow sound to start from a tap. */
function whistle(): void {
  audio ??= new AudioContext();
  void audio.resume();
  const now = audio.currentTime;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.12);
  gain.gain.setValueAtTime(0.06, now + 0.8);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
  gain.connect(audio.destination);
  for (const pitch of [311, 370, 466]) {
    const note = audio.createOscillator();
    note.type = 'triangle';
    note.frequency.setValueAtTime(pitch * 0.94, now);
    note.frequency.linearRampToValueAtTime(pitch, now + 0.2);
    note.connect(gain);
    note.start(now);
    note.stop(now + 1.25);
  }
}

export function cue(name: Cue): void {
  window.dispatchEvent(new CustomEvent('sawdust:cue', { detail: name }));
  try {
    whistle();
  } catch {
    // No sound on this device; the steam still shows.
  }
}
