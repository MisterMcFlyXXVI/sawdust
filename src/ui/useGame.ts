import { useSyncExternalStore } from 'react';
import { game } from '../engine/store';

/** Re-renders when the game publishes a change (about four times a second). */
export function useGame() {
  useSyncExternalStore(game.subscribe, game.getVersion);
  return game;
}

export const money = (value: number) => `$${value.toFixed(2)}`;
