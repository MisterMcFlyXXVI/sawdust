/** Matches what is heard to what the lot is doing. */
import { blueLaw } from '../engine/modifiers';
import type { GameStore } from '../engine/store';
import { cue, setLoop } from './sound';

let phase = '';
let gust = 0;

export function soundscape(game: GameStore, seconds: number, parading: boolean, windy: boolean): void {
  const s = game.state;
  const moving = game.transit?.phase === 'rolling';
  const quiet = s.speed === 0 || game.story !== null || game.inspect !== null;
  const home = s.mode === 'winter_quarters';
  const onLot = !quiet && !moving;

  // Blue laws silence the calliope on Sundays.
  setLoop('calliope', onLot && !blueLaw(s) ? (parading ? 0.55 : home ? 0.1 : s.show.phase === 'performing' ? 0.22 : 0.15) : 0);
  setLoop('murmur', onLot && !home ? Math.min(0.5, s.guests.length / 50) : 0);
  setLoop('rails', !quiet && moving && !game.transit?.halted ? 0.45 : 0);

  if (s.show.phase !== phase) {
    if (onLot && !home) {
      if (s.show.phase === 'performing') cue('drumroll');
      else if (phase === 'performing' && s.show.lastApplause === 'thunderous') cue('cymbal');
    }
    phase = s.show.phase;
  }
  if (onLot && windy && seconds > gust) {
    cue('canvas');
    gust = seconds + 6 + Math.random() * 8;
  }
}
