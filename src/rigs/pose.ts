import type { PartMotion } from './types';

/**
 * How far the whole figure sinks so swinging legs keep their feet on the
 * ground: a leg at an angle reaches less far down than a straight one.
 */
export function strideDrop(hipToGround: number, legDegrees: number): number {
  return hipToGround * (1 - Math.cos((legDegrees * Math.PI) / 180));
}

/** Same sine pose as scripts/bake-sprites.mjs, so live rigs and baked sheets match. */
export function poseAt(motion: PartMotion | undefined, cycle: number): { degrees: number; bob: number } {
  const wave = Math.sin(2 * Math.PI * (cycle + (motion?.phase ?? 0)));
  return { degrees: (motion?.angle ?? 0) + (motion?.rotate ?? 0) * wave, bob: (motion?.bob ?? 0) * wave };
}
