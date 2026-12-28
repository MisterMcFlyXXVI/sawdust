/** The Grand Street Parade and the After-Show. Pure game logic. */
import { townFee } from './modifiers';
import type { GameState } from './types';

/** Sunday laws and a young outfit keep the wagons off the street. */
export const paradeRank = (s: GameState) => s.tier >= 5 || (s.tier >= 3 && s.mode === 'campaigns');
export const paradeReady = (s: GameState) => s.mode !== 'winter_quarters' && paradeRank(s) && !s.career.visit.paraded;
export const PARADE_FEE = 12;
export const paradeFee = (s: GameState) => (s.mode === 'sandbox' ? 0 : townFee(s, PARADE_FEE));
export const paradeBuzz = (s: GameState) => 8 + s.tier * 2;

export const AFTERSHOW_TIER = 3;
export const afterShowOpen = (s: GameState) => s.tier >= AFTERSHOW_TIER;
/** Blue Ribbons on the bill sell more seats: 1% each, up to 30%. */
export const ribbonDraw = (s: GameState) => Math.min(30, s.career.ribbons.length);
const hasConcert = (s: GameState) => s.structures.some((p) => p.type === 'concert_tent');

/** What the After-Show takes from a house, at half the ticket price. */
export function afterShowTake(s: GameState, audience: number, thunderous: boolean, ticket: number): number {
  const share = (thunderous ? 0.45 : 0.12) * (hasConcert(s) ? 1.4 : 1) * (1 + ribbonDraw(s) / 100);
  return Math.floor(audience * Math.min(1, share)) * ticket * 0.5;
}
