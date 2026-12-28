/**
 * Every sound in the show, worked out as plain numbers: no files, no libraries.
 * Loops are rendered once, so playing them costs next to nothing.
 */
export const RATE = 22050;

export type Sample = 'calliope' | 'murmur' | 'rails' | 'whistle' | 'drumroll' | 'cymbal' | 'canvas';

const buffer = (seconds: number) => new Float32Array(Math.round(seconds * RATE));
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const TAU = Math.PI * 2;

/** Repeatable hiss, so the show sounds the same every night. */
function noise(seed: number): () => number {
  let n = seed >>> 0 || 1;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return ((n >>> 0) / 0xffffffff) * 2 - 1;
  };
}

/** A steam pipe: soft square with a breathy wobble. Notes that run past the end wrap round. */
function pipe(out: Float32Array, at: number, seconds: number, midi: number, level: number): void {
  const length = Math.round(seconds * RATE);
  const start = Math.round(at * RATE);
  const pitch = hz(midi);
  let phase = 0;
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    phase += (TAU * pitch * (1 + 0.004 * Math.sin(TAU * 6 * t))) / RATE;
    const tone = Math.sin(phase) + 0.33 * Math.sin(3 * phase) + 0.14 * Math.sin(5 * phase) + 0.2 * Math.sin(2 * phase);
    const envelope = Math.min(1, t / 0.02, (seconds - t) / 0.05);
    const to = (start + i) % out.length;
    out[to] = out[to]! + tone * envelope * level;
  }
}

/** An original sixteen-bar waltz: melody notes per bar, then each bar's bass and chord. */
const TUNE: number[][] = [
  [76, 79, 84], [83, 0, 79], [81, 77, 81], [79, 0, 0], [77, 81, 86], [84, 0, 81], [79, 83, 86], [84, 0, 0],
  [88, 86, 84], [86, 0, 81], [83, 84, 86], [84, 0, 79], [81, 83, 84], [88, 0, 84], [86, 83, 79], [84, 0, 0],
];
const CHORDS: [number, number, number][] = [
  [48, 64, 67], [48, 64, 67], [53, 65, 69], [48, 64, 67], [50, 65, 69], [53, 65, 69], [55, 65, 71], [48, 64, 67],
  [48, 64, 67], [50, 66, 69], [55, 65, 71], [48, 64, 67], [53, 65, 69], [48, 64, 67], [55, 65, 71], [48, 64, 67],
];

function calliope(): Float32Array {
  const beat = 0.34;
  const out = buffer(TUNE.length * 3 * beat);
  TUNE.forEach((bar, b) => {
    const [bass, third, fifth] = CHORDS[b]!;
    pipe(out, b * 3 * beat, beat * 0.9, bass, 0.14);
    for (const n of [1, 2]) for (const note of [third, fifth]) pipe(out, (b * 3 + n) * beat, beat * 0.45, note, 0.05);
    bar.forEach((note, i) => {
      if (!note) return;
      let held = 1;
      while (i + held < 3 && !bar[i + held]) held++;
      pipe(out, (b * 3 + i) * beat, held * beat * 0.92, note, 0.17);
    });
  });
  return out;
}

/** Many low voices heard through canvas: filtered hiss that swells unevenly. */
function murmur(): Float32Array {
  const out = buffer(8);
  const hiss = noise(1871);
  let a = 0;
  let b = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    a += (hiss() - a) * 0.09;
    b += (a - b) * 0.02;
    // Whole cycles over the loop, so the seam is silent.
    const swell = 0.6 + 0.25 * Math.sin((TAU * 3 * t) / 8) + 0.15 * Math.sin((TAU * 11 * t) / 8 + 2);
    out[i] = (a - b) * swell * 1.6;
  }
  return out;
}

/** A short knock of wood, iron or canvas added at a moment. */
function knock(out: Float32Array, at: number, seconds: number, smooth: number, level: number, seed: number, ring = 0): void {
  const hiss = noise(seed);
  const start = Math.round(at * RATE);
  let low = 0;
  for (let i = 0; i < seconds * RATE && start + i < out.length; i++) {
    const t = i / RATE;
    low += (hiss() - low) * smooth;
    const tone = ring ? 0.5 * Math.sin(TAU * ring * t) : 0;
    out[start + i] = out[start + i]! + (low + tone) * level * Math.exp((-5 * t) / seconds);
  }
}

/** Two pairs of wheels over a rail joint. */
function rails(): Float32Array {
  const out = buffer(1.2);
  [0, 0.14, 0.6, 0.74].forEach((at, i) => knock(out, at, 0.11, 0.18, i % 2 ? 0.55 : 0.8, 40 + i, 92));
  return out;
}

/** A three-note steam chime with the hiss of the valve. */
function whistle(): Float32Array {
  const out = buffer(1.5);
  const hiss = noise(1919);
  const phases = [0, 0, 0];
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const bend = Math.min(1, 0.94 + t * 0.3);
    const envelope = Math.min(1, t / 0.12, (1.5 - t) / 0.4);
    let tone = 0;
    [311, 370, 466].forEach((pitch, n) => {
      phases[n] = phases[n]! + (TAU * pitch * bend) / RATE;
      tone += Math.sin(phases[n]!) + 0.25 * Math.sin(3 * phases[n]!);
    });
    low += (hiss() - low) * 0.4;
    out[i] = (tone * 0.16 + low * 0.22) * envelope;
  }
  return out;
}

function drumroll(): Float32Array {
  const out = buffer(1.6);
  for (let n = 0, at = 0; at < 1.45; n++, at += 0.042) knock(out, at, 0.06, 0.55, 0.12 + 0.4 * (at / 1.45) ** 2, 500 + n, n % 2 ? 180 : 0);
  return out;
}

function cymbal(): Float32Array {
  const out = buffer(1.4);
  const hiss = noise(88);
  let low = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / RATE;
    const raw = hiss();
    low += (raw - low) * 0.5;
    out[i] = (raw - low) * Math.exp(-3.2 * t) * Math.min(1, t / 0.004) * 0.6;
  }
  knock(out, 0, 0.25, 0.08, 0.9, 89, 62);
  return out;
}

/** A tent wall taking the wind. */
function canvas(): Float32Array {
  const out = buffer(0.9);
  [0, 0.16, 0.27, 0.5].forEach((at, i) => knock(out, at, 0.2 + i * 0.03, 0.07, 1.1 - i * 0.18, 700 + i));
  return out;
}

const MAKERS: Record<Sample, () => Float32Array> = { calliope, murmur, rails, whistle, drumroll, cymbal, canvas };

export function render(name: Sample): Float32Array {
  const out = MAKERS[name]();
  for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i]!));
  return out;
}
