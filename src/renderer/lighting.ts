/** Day -> Crimson Dusk -> Midnight Prussian ramp, plus the burning-canvas state. */
export interface Lighting {
  /** Multiplied over ground and world. */
  tint: number;
  /** Soft colour wash in the grading layer. */
  wash: number;
  washAlpha: number;
  /** Kerosene pool strength, 0-1. */
  lamps: number;
  /** Carbon-arc beam strength, 0-1. */
  beams: number;
  /** Crossfade weights for the day, dusk and night skies. */
  sky: [number, number, number];
}

const DAY: Lighting = { tint: 0xfbf1dc, wash: 0xd49a2a, washAlpha: 0.05, lamps: 0.12, beams: 0, sky: [1, 0, 0] };
const DUSK: Lighting = { tint: 0xd99478, wash: 0x9e2b25, washAlpha: 0.16, lamps: 0.6, beams: 0.22, sky: [0, 1, 0] };
const NIGHT: Lighting = { tint: 0x5b6890, wash: 0x1b2838, washAlpha: 0.2, lamps: 1, beams: 0.55, sky: [0, 0, 1] };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function mixColor(a: number, b: number, t: number): number {
  const channel = (shift: number) => Math.round(lerp((a >> shift) & 255, (b >> shift) & 255, t)) << shift;
  return channel(16) | channel(8) | channel(0);
}

/** @param time 0 = day, 0.5 = dusk, 1 = night */
export function lightingAt(time: number): Lighting {
  const [from, to, t] = time < 0.5 ? [DAY, DUSK, time * 2] : [DUSK, NIGHT, time * 2 - 1];
  return {
    tint: mixColor(from.tint, to.tint, t),
    wash: mixColor(from.wash, to.wash, t),
    washAlpha: lerp(from.washAlpha, to.washAlpha, t),
    lamps: lerp(from.lamps, to.lamps, t),
    beams: lerp(from.beams, to.beams, t),
    sky: [0, 1, 2].map((i) => lerp(from.sky[i] ?? 0, to.sky[i] ?? 0, t)) as [number, number, number],
  };
}

/** Blends a lighting state toward fire; `flicker` swings between crimson (0) and amber (1). */
export function withFire(base: Lighting, fire: number, flicker: number): Lighting {
  return {
    ...base,
    tint: mixColor(base.tint, mixColor(0xb8483a, 0xf29a58, flicker), fire),
    wash: mixColor(base.wash, 0x9e2b25, fire),
    washAlpha: lerp(base.washAlpha, 0.2, fire),
    lamps: lerp(base.lamps, 1, fire),
    beams: base.beams * (1 - fire),
  };
}
