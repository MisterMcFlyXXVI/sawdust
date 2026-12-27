/** Which cars make up the show train. Pure: derived from the outfit, never saved. */
import { trainData } from '../data';
import type { GameState } from './types';

export interface Car {
  kind: 'loco' | 'tender' | 'flat' | 'coach' | 'box';
  /** Art key: the car itself, or for a flatcar the load riding on it. */
  asset: string | null;
  label: string;
}

/**
 * Locomotive first. Small outfits haul one wagon; big ones string out a railroad
 * show. Sandbox couples one of every car so they can all be looked over.
 */
export function consist(s: GameState): Car[] {
  const tier = Math.max(1, Math.min(8, s.tier));
  const all = s.mode === 'sandbox';
  const limit = trainData.freightByTier[tier - 1] ?? 1;
  const placed = (type: string) => s.structures.filter((p) => p.type === type).length;

  const freight: Car[] = [];
  for (const load of trainData.loads) {
    // Wagons travel one to a flatcar; the rest of a kind stack together.
    const cars = Math.min(placed(load.type), load.type === 'wagon' ? 3 : 1);
    for (let i = 0; i < cars; i++) freight.push({ kind: 'flat', asset: load.type, label: load.name });
  }
  if (!freight.length) freight.push({ kind: 'flat', asset: 'wagon', label: 'Show Wagon' });

  // The canvas and baggage car joins when the freight overflows, or from Tier 3.
  const canvas = Math.min(2, placed('rail_car') + (all || freight.length > limit || tier >= 3 ? 1 : 0));
  const baggage: Car[] = Array.from({ length: canvas }, () => ({ kind: 'box', asset: 'canvas_car', label: 'Canvas and Baggage' }));

  const performers: Car[] = trainData.showCars
    .filter((c) => !(c.animal && s.noAnimals))
    .filter((c) => all || tier >= c.tier || (c.with !== undefined && placed(c.with) > 0))
    .map((c) => ({ kind: 'box', asset: c.asset, label: c.name }));

  // Crew ride with the freight until the outfit can run a sleeper.
  const sleepers = Math.max(all ? 1 : 0, s.crew.length ? (trainData.coachesByTier[tier - 1] ?? 0) : 0);
  const coaches: Car[] = Array.from({ length: sleepers }, () => ({ kind: 'coach', asset: 'coach', label: 'Coach' }));

  return [
    { kind: 'loco', asset: 'locomotive', label: 'Engine' },
    { kind: 'tender', asset: 'tender', label: 'Tender' },
    ...baggage,
    ...freight.slice(0, limit),
    ...performers,
    ...coaches,
  ];
}
