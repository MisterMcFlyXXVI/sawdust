import { acts, roustabouts } from '../data';
import { GATE } from './grid';
import { newCareer } from './tour';
import type { Crew, GameState, Identity } from './types';

const POSTS: Record<string, [number, number, number]> = {
  ringmaster: [6, 6, 1],
  sweeper: [8, 8, 3],
  rigger: [2, 6, 2],
  canvas_crew: [6, 2, 2],
  bouncer: [9, 9, 2],
};

export function crewMember(role: string, post?: [number, number, number]): Crew {
  const [col, row, radius] = post ?? POSTS[role] ?? [GATE.col - 1, GATE.row - 1, 2];
  return {
    role, x: col + 0.5, y: row + 0.5, path: [], facingLeft: false,
    state: 'patrol', anim: 'idle', timer: 1, zone: { col, row, radius }, litterId: null,
  };
}

export const DEFAULT_IDENTITY: Identity = { stageName: 'The Ringmaster', hat: 'topper', coat: 'crimson', mask: false, livery: 'campaign' };

/** A fresh Tier 1 lot. */
export function newGame(overrides: Partial<GameState> = {}): GameState {
  return {
    elapsed: 0,
    speed: 1,
    mode: 'campaigns',
    campaignId: 'america',
    stopIndex: 0,
    showName: 'Sawdust',
    rebrands: 0,
    tier: 1,
    cash: 150,
    reputation: 20,
    buzz: 25,
    rigging: 60,
    canvas: 70,
    weatherId: 'fair',
    structures: [
      { id: 1, type: 'big_top', col: 1, row: 1 },
      { id: 2, type: 'booth_ticket', col: 8, row: 5 },
      { id: 3, type: 'wagon', col: 4, row: 8 },
      { id: 4, type: 'lamp_post', col: 11, row: 8 },
      { id: 5, type: 'lamp_post', col: 8, row: 11 },
    ],
    guests: [],
    crew: roustabouts.map((r) => crewMember(r.id)),
    litter: [],
    show: { actId: acts[0]?.id ?? '', phase: 'doors', timer: 30, lastApplause: null },
    ruckus: null,
    headliner: '',
    star: null,
    afterShow: false,
    identity: { ...DEFAULT_IDENTITY },
    day: 0,
    noAnimals: false,
    rival: false,
    infamy: 0,
    saturation: 0,
    townShows: 0,
    town: '',
    history: [],
    career: newCareer(overrides.cash ?? 150),
    drink: 'hot',
    forceSunday: false,
    spawnTimer: 1,
    serveTimer: 1,
    news: 'The wagons are in. Doors open!',
    nextId: 100,
    ...overrides,
  };
}
