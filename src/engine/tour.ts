/**
 * The tour: where the show stands, where the line goes, what a town can win and
 * what those wins build at Winter Quarters. Pure game logic.
 */
import { campaigns, ribbons, tiers, trophies } from '../data';
import type { Ordinance, Palette, Stop, Trophy } from '../data/types';
import type { Career, GameState, Visit } from './types';

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'] as const;
export const SEASON_SECONDS = 90;
/** The tour that must be finished before the line can be ridden for ever. */
const ENDLESS_AFTER = 'america';

export const campaignOf = (s: GameState) => campaigns.find((c) => c.id === s.campaignId) ?? campaigns[0]!;
export const stopOf = (s: GameState): Stop => campaignOf(s).stops[s.stopIndex] ?? campaignOf(s).stops[0]!;
export const ordinancesOf = (s: GameState): Ordinance[] => [stopOf(s).ordinance];
export const paletteOf = (s: GameState): Palette => stopOf(s).palette ?? campaignOf(s).palette;

export const newVisit = (cash: number): Visit => ({ cash, thunder: 0, favourite: 0, house: 0, fines: 0, brawls: 0, late: 0, headline: null, paraded: false, after: 0 });
export const newCareer = (cash = 0): Career => ({ played: [], ribbons: [], toursDone: [], endless: false, positions: {}, visit: newVisit(cash), best: null, worst: null, seasonClock: 0 });

export const stopKey = (s: GameState, stop = stopOf(s)) => `${s.campaignId}:${stop.id}`;
export const ribbonKey = (s: GameState, ribbon: string, stop = stopOf(s)) => `${stopKey(s, stop)}:${ribbon}`;
export const ribbonName = (id: string) => ribbons.find((r) => r.id === id)?.name ?? id;

export const endlessOpen = (s: GameState) => s.career.toursDone.includes(ENDLESS_AFTER);

/** Stops the line leads to from here, as indexes into the campaign. */
export function nextStops(s: GameState): number[] {
  const { stops } = campaignOf(s);
  if (s.career.endless && endlessOpen(s)) {
    // Two other towns, the same two until the next show day.
    const others = stops.map((_, i) => i).filter((i) => i !== s.stopIndex);
    const first = others.splice((s.day * 7 + s.stopIndex * 3) % others.length, 1)[0]!;
    return [first, others[(s.day * 5 + 1) % others.length]!];
  }
  const stop = stopOf(s);
  const listed = stop.next?.map((id) => stops.findIndex((t) => t.id === id)).filter((i) => i >= 0);
  if (listed?.length) return listed;
  // The end of the line loops home for another lap.
  return [stop.next ? 0 : (s.stopIndex + 1) % stops.length];
}

export const isFinale = (s: GameState) => {
  const stop = stopOf(s);
  return stop.next ? stop.next.length === 0 : s.stopIndex === campaignOf(s).stops.length - 1;
};

/** Whether leaving now would win this ribbon. */
export function ribbonMet(s: GameState, id: string, readiness: number, paying: number): boolean {
  const v = s.career.visit;
  const stayed = s.townShows >= 2;
  switch (id) {
    case 'clean_run': return stayed && !v.late && !v.brawls && !v.fines;
    case 'beat_parade': return v.thunder >= 2;
    case 'blue_profit': return stayed && !v.fines && s.cash > v.cash;
    case 'ovation': return v.thunder >= 4;
    case 'packed': return v.house >= 0.8;
    case 'favourite': return v.favourite >= 2;
    case 'good_press': return stayed && s.infamy <= 10;
    case 'paying': return s.cash - v.cash >= paying;
    case 'shipshape': return stayed && readiness >= 70;
    case 'spotless': return stayed && s.litter.length <= 3;
    default: return false;
  }
}

export const houseShare = (s: GameState, audience: number) => Math.min(1, audience / (tiers[s.tier - 1]?.guestCap ?? 14));

/** Keeps the best and worst the papers have said, for this town and for the whole career. */
export function headline(s: GameState, text: string, score: number): void {
  if (s.mode !== 'campaigns') return;
  const line = { text, town: stopOf(s).name, day: s.day, score };
  const c = s.career;
  if (!c.visit.headline || Math.abs(score) > Math.abs(c.visit.headline.score)) c.visit.headline = line;
  if (score > 0 && (!c.best || score > c.best.score)) c.best = line;
  if (score < 0 && (!c.worst || score < c.worst.score)) c.worst = line;
}

const meets = (c: Career, t: Trophy) =>
  t.tour ? c.toursDone.includes(t.tour) : t.ribbons ? c.ribbons.length >= t.ribbons : c.played.length >= (t.stops ?? 0);
export const trophiesWon = (s: GameState) => trophies.filter((t) => meets(s.career, t));
export const has = (s: GameState, id: string) => trophies.some((t) => t.id === id && meets(s.career, t));

export const seasonOf = (s: GameState) => SEASONS[Math.floor(s.career.seasonClock / SEASON_SECONDS) % SEASONS.length]!;

export type GroundKind = 'dirt' | 'mud' | 'snow' | 'cobble';
/** Weather lies on top of the town's own ground. */
export function groundOf(s: GameState, condition: string): GroundKind {
  if (s.mode === 'winter_quarters') return condition === 'snow' ? 'snow' : condition === 'mud' ? 'mud' : 'dirt';
  if (condition === 'snow') return 'snow';
  const own = stopOf(s).ground;
  return condition === 'mud' && own !== 'cobble' ? 'mud' : own;
}
