/** Headline performers: who is booked and what they add or cost. Pure game logic. */
import { performers } from '../data';
import { stopOf } from './tour';
import type { GameState } from './types';

export const starOf = (s: GameState) => performers.find((p) => p.id === s.headliner);
export const starAboveTier = (s: GameState, id = s.headliner) => (performers.find((p) => p.id === id)?.tier ?? 0) > s.tier;
/** An animal act sits out where animals are barred, but still draws wages. */
export const starBarred = (s: GameState) => s.noAnimals && !!starOf(s)?.tags.includes('animal');
/** The booked star, only if they can go on in this town. */
export const starOn = (s: GameState) => (starBarred(s) ? undefined : starOf(s));
export const starLiked = (s: GameState) => !!starOn(s)?.tags.some((tag) => stopOf(s).likes.includes(tag));
export const starCrowd = (s: GameState) => ((starOn(s)?.crowdPct ?? 100) / 100) * (starLiked(s) ? 1.05 : 1);
/** Reputation lost each show by billing a star the outfit cannot live up to. */
export const starDrain = (s: GameState) => (starAboveTier(s) ? 2 + (starOf(s)?.prestige ?? 0) : 0);
