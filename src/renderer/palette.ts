/** The only colours the renderer uses (see ART_BIBLE.md). No pure black or white. */
export const PALETTE = {
  cream: '#F0E4CC',
  newsprint: '#E6D5B8',
  vermilion: '#9E2B25',
  teal: '#1F5C66',
  gold: '#D49A2A',
  walnut: '#4A3222',
  prussian: '#1B2838',
  ink: '#1E1A18',
  amber: '#FFB347',
  arc: '#FFF4D6',
} as const;

export function rgba(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
