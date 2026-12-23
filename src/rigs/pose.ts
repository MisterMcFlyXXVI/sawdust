import type { PartMotion } from './types';

/** Same sine pose as scripts/bake-sprites.mjs, so live rigs and baked sheets match. */
export function poseAt(motion: PartMotion | undefined, cycle: number): { degrees: number; bob: number } {
  const wave = Math.sin(2 * Math.PI * (cycle + (motion?.phase ?? 0)));
  return { degrees: (motion?.angle ?? 0) + (motion?.rotate ?? 0) * wave, bob: (motion?.bob ?? 0) * wave };
}
