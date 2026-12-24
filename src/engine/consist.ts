/** Which cars make up the show train. Pure: derived from the outfit, never saved. */
import { trainData } from '../data';
import type { GameState } from './types';

export interface Car {
  kind: 'loco' | 'tender' | 'flat' | 'coach' | 'box';
  /** Sprite key to ride on the car; the renderer draws a silhouette if it has no art. */
  asset: string | null;
  label: string;
}

/** Locomotive first. Small outfits haul one wagon; big ones string out a railroad show. */
export function consist(s: GameState): Car[] {
  const tier = Math.max(1, Math.min(8, s.tier));
  const limit = trainData.freightByTier[tier - 1] ?? 1;

  const freight: Car[] = [];
  for (const load of trainData.loads) {
    const placed = s.structures.filter((p) => p.type === load.type).length;
    // Wagons travel one to a flatcar; the rest of a kind stack together.
    const cars = load.type === 'wagon' ? Math.min(placed, 3) : Math.min(placed, 1);
    for (let i = 0; i < cars; i++) freight.push({ kind: 'flat', asset: load.type, label: load.name });
  }
  if (!freight.length) freight.push({ kind: 'flat', asset: 'wagon', label: 'Show Wagon' });

  const hauled = freight.slice(0, limit);
  // The canvas and baggage car joins when the freight overflows, or from Tier 3.
  const owned = s.structures.filter((p) => p.type === 'rail_car').length;
  const canvas = Math.min(2, owned + (freight.length > limit || tier >= 3 ? 1 : 0));
  for (let i = 0; i < canvas; i++) hauled.push({ kind: 'box', asset: 'canvas_car', label: 'Canvas and Baggage' });

  // Crew ride with the freight until the outfit can run a sleeper.
  const sleepers = s.crew.length ? (trainData.coachesByTier[tier - 1] ?? 0) : 0;
  const coaches: Car[] = Array.from({ length: sleepers }, () => ({ kind: 'coach', asset: 'coach', label: 'Coach' }));

  return [{ kind: 'loco', asset: 'locomotive', label: 'Engine' }, { kind: 'tender', asset: 'tender', label: 'Tender' }, ...hauled, ...coaches];
}
