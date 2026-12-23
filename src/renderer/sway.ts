/** The sway hook: two layered sine waves, roughly -1..1 times `strength`. */
export function sway(seconds: number, strength: number, phase = 0): number {
  return strength * (Math.sin(seconds * 1.6 + phase) * 0.75 + Math.sin(seconds * 3.7 + phase * 2) * 0.25);
}
