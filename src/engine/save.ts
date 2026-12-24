/** localStorage persistence with a schema version guard. Anything odd = fresh game. */
import { acts, campaigns, modes, roustabouts, structureTypes, tiers } from '../data';
import { fits } from './grid';
import { crewMember, newGame } from './state';
import type { GameState, Placed } from './types';

const KEY = 'sawdust.save';
/** Raise this when the saved shape changes. */
const VERSION = 1;

export interface Lighting {
  /** 0 = day, 0.5 = dusk, 1 = night */
  time: number;
  grid: boolean;
}

interface SaveFile {
  version: number;
  game: Pick<GameState, 'mode' | 'campaignId' | 'stopIndex' | 'showName' | 'rebrands' | 'tier' | 'cash' | 'reputation' | 'buzz' | 'rigging' | 'canvas' | 'weatherId' | 'structures' | 'nextId'> & {
    actId: string;
    crew: { role: string; zone: { col: number; row: number; radius: number } }[];
  };
  lighting: Lighting;
}

export const DEFAULT_LIGHTING: Lighting = { time: 0.5, grid: false };

function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Save file does not match this version of the game');
}
const number = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

export function serialize(state: GameState, lighting: Lighting): string {
  const { mode, campaignId, stopIndex, showName, rebrands, tier, cash, reputation, buzz, rigging, canvas, weatherId, structures, nextId } = state;
  const file: SaveFile = {
    version: VERSION,
    game: {
      mode, campaignId, stopIndex, showName, rebrands, tier, cash, reputation, buzz, rigging, canvas, weatherId, structures, nextId,
      actId: state.show.actId,
      crew: state.crew.map(({ role, zone }) => ({ role, zone })),
    },
    lighting,
  };
  return JSON.stringify(file);
}

/** Throws on anything corrupt, from another version, or no longer valid. */
export function deserialize(text: string): { state: GameState; lighting: Lighting } {
  const file = JSON.parse(text) as SaveFile;
  check(file?.version === VERSION);
  const g = file.game;
  check(modes.some((m) => m.id === g.mode));
  const campaign = campaigns.find((c) => c.id === g.campaignId);
  check(campaign && Number.isInteger(g.stopIndex) && number(g.stopIndex, 0, Math.max(0, campaign.stops.length - 1)));
  check(typeof g.showName === 'string' && number(g.rebrands, 0, 1e6) && number(g.nextId, 0, 1e12));
  check(Number.isInteger(g.tier) && number(g.tier, 1, tiers.length));
  check(number(g.cash, 0, 1e9) && [g.reputation, g.buzz, g.rigging, g.canvas].every((v) => number(v, 0, 100)));

  check(Array.isArray(g.structures));
  const placed: Placed[] = [];
  for (const s of g.structures) {
    check(structureTypes.some((t) => t.id === s.type) && Number.isInteger(s.col) && Number.isInteger(s.row) && number(s.id, 0, 1e12));
    check(fits(placed, s.type, s.col, s.row) && !placed.some((p) => p.id === s.id));
    placed.push({ id: s.id, type: s.type, col: s.col, row: s.row });
  }

  check(Array.isArray(g.crew));
  const crew = g.crew.map(({ role, zone }) => {
    check(roustabouts.some((r) => r.id === role) && number(zone.col, 0, 11) && number(zone.row, 0, 11) && number(zone.radius, 0, 12));
    return crewMember(role, [zone.col, zone.row, zone.radius]);
  });
  check(new Set(crew.map((c) => c.role)).size === crew.length);

  const state = newGame({
    mode: g.mode, campaignId: g.campaignId, stopIndex: g.stopIndex, showName: g.showName, rebrands: g.rebrands,
    tier: g.tier, cash: g.cash, reputation: g.reputation, buzz: g.buzz, rigging: g.rigging, canvas: g.canvas,
    weatherId: g.weatherId, structures: placed, crew,
    nextId: Math.max(g.nextId, ...placed.map((p) => p.id + 1)),
    news: 'Welcome back. The wagons are where you left them.',
  });
  if (acts.some((a) => a.id === g.actId)) state.show.actId = g.actId;
  const time = number(file.lighting?.time, 0, 1) ? file.lighting.time : DEFAULT_LIGHTING.time;
  return { state, lighting: { time, grid: file.lighting?.grid === true } };
}

export function load(): { state: GameState; lighting: Lighting } {
  try {
    const text = localStorage.getItem(KEY);
    if (text) return deserialize(text);
  } catch (error) {
    console.warn('Starting a new game:', error);
  }
  return { state: newGame(), lighting: { ...DEFAULT_LIGHTING } };
}

export function store(state: GameState, lighting: Lighting): void {
  try {
    localStorage.setItem(KEY, serialize(state, lighting));
  } catch {
    // Private browsing or a full disk: the game carries on unsaved.
  }
}
