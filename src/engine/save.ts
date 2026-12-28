/** localStorage persistence with a schema version guard. Anything odd = fresh game. */
import { acts, campaigns, identityOptions, modes, modifierData, performers, roustabouts, structureTypes, tiers, wardrobe } from '../data';
import { fits } from './grid';
import { cleanName } from './names';
import { HISTORY_LENGTH } from './transit';
import { crewMember, DEFAULT_IDENTITY, newGame } from './state';
import { newCareer } from './tour';
import type { Career, GameState, Headline, Identity, Placed, Visit } from './types';

const KEY = 'sawdust.save';
/** Raise this when the saved shape changes, and teach deserialize the old one. */
const VERSION = 3;

export interface Lighting {
  /** 0 = day, 0.5 = dusk, 1 = night */
  time: number;
  grid: boolean;
}

interface SaveFile {
  version: number;
  game: Pick<GameState, 'mode' | 'campaignId' | 'stopIndex' | 'showName' | 'rebrands' | 'tier' | 'cash' | 'reputation' | 'buzz' | 'rigging' | 'canvas' | 'weatherId' | 'structures' | 'nextId' | 'identity' | 'day' | 'noAnimals' | 'rival' | 'infamy' | 'drink' | 'forceSunday' | 'saturation' | 'townShows' | 'town' | 'history' | 'career' | 'headliner' | 'afterShow'> & {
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
  const { mode, campaignId, stopIndex, showName, rebrands, tier, cash, reputation, buzz, rigging, canvas, weatherId, structures, nextId, identity, day, noAnimals, rival, infamy, drink, forceSunday, saturation, townShows, town, history, career, headliner, afterShow } = state;
  const file: SaveFile = {
    version: VERSION,
    game: {
      mode, campaignId, stopIndex, showName, rebrands, tier, cash, reputation, buzz, rigging, canvas, weatherId, structures, nextId,
      identity, day, noAnimals, rival, infamy, drink, forceSunday, saturation, townShows, town, history, career, headliner, afterShow,
      actId: state.show.actId,
      crew: state.crew.map(({ role, zone }) => ({ role, zone })),
    },
    lighting,
  };
  return JSON.stringify(file);
}

/** A damaged or retired costume choice falls back piece by piece, not the whole save. */
function identityFrom(saved: Partial<Identity> | undefined): Identity {
  const known = (list: { id: string }[], id: unknown, fallback: string) => (list.some((o) => o.id === id) ? (id as string) : fallback);
  const name = typeof saved?.stageName === 'string' ? cleanName(saved.stageName).slice(0, 28) : '';
  return {
    stageName: name || DEFAULT_IDENTITY.stageName,
    hat: known(wardrobe.hats, saved?.hat, DEFAULT_IDENTITY.hat),
    coat: known(wardrobe.coats, saved?.coat, DEFAULT_IDENTITY.coat),
    mask: saved?.mask === true,
    livery: known(identityOptions.liveries, saved?.livery, DEFAULT_IDENTITY.livery),
  };
}

const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 80) : undefined);
const keys = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === 'string' && k.length < 80))].slice(0, 600) : []);
const headlineFrom = (h: Partial<Headline> | null | undefined): Headline | null =>
  h && typeof h.text === 'string' && typeof h.town === 'string' && number(h.day, 0, 1e9) && number(h.score, -1e6, 1e6) ? (h as Headline) : null;

/** Career progress is mended piece by piece, so one bad entry never costs the ribbons. */
function careerFrom(saved: Partial<Career> | undefined, cash: number): Career {
  const fresh = newCareer(cash);
  if (!saved || typeof saved !== 'object') return fresh;
  const v = (saved.visit ?? {}) as Partial<Visit>;
  const count = (n: unknown, max = 1e6) => (number(n, 0, max) ? (n as number) : 0);
  return {
    played: keys(saved.played),
    ribbons: keys(saved.ribbons),
    toursDone: keys(saved.toursDone),
    endless: saved.endless === true,
    positions: Object.fromEntries(campaigns.map((c) => [c.id, saved.positions?.[c.id]]).filter(([id, i]) => number(i, 0, campaigns.find((c) => c.id === id)!.stops.length - 1) && Number.isInteger(i))),
    visit: {
      cash: number(v.cash, 0, 1e9) ? v.cash! : cash,
      thunder: count(v.thunder), favourite: count(v.favourite), house: count(v.house, 1),
      fines: count(v.fines), brawls: count(v.brawls), late: count(v.late),
      headline: headlineFrom(v.headline),
      paraded: v.paraded === true, after: count(v.after, 1e9),
    },
    best: headlineFrom(saved.best),
    worst: headlineFrom(saved.worst),
    seasonClock: count(saved.seasonClock, 1e9),
  };
}

/** A damaged ledger entry is dropped, never the whole save. */
function historyFrom(saved: unknown): GameState['history'] {
  if (!Array.isArray(saved)) return [];
  return (saved as Partial<GameState['history'][number]>[])
    .filter((h) => number(h?.day, 0, 1e9) && typeof h.town === 'string' && typeof h.weather === 'string' && number(h.shows, 0, 100))
    .map((h) => ({ ...h, date: text(h.date), headline: text(h.headline), ribbons: keys(h.ribbons) }))
    .slice(0, HISTORY_LENGTH) as GameState['history'];
}

/** Throws on anything corrupt, from another version, or no longer valid. */
export function deserialize(text: string): { state: GameState; lighting: Lighting } {
  const file = JSON.parse(text) as SaveFile;
  // Version 1 had no town rules or identity, and 2 no career; those take their defaults below.
  check(file?.version === 1 || file?.version === 2 || file?.version === VERSION);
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

  // Older towns were only names; stand the show at the matching stop if there is one.
  const named = file.version < VERSION ? campaign.stops.findIndex((t) => t.name === g.town) : -1;
  const stopIndex = named >= 0 ? named : g.stopIndex;

  const state = newGame({
    mode: g.mode, campaignId: g.campaignId, stopIndex, showName: cleanName(g.showName), rebrands: g.rebrands,
    tier: g.tier, cash: g.cash, reputation: g.reputation, buzz: g.buzz, rigging: g.rigging, canvas: g.canvas,
    weatherId: g.weatherId, structures: placed, crew,
    nextId: Math.max(g.nextId, ...placed.map((p) => p.id + 1)),
    identity: identityFrom(g.identity),
    day: number(g.day, 0, 1e9) ? Math.floor(g.day) : 0,
    noAnimals: g.noAnimals === true,
    rival: g.rival === true,
    infamy: number(g.infamy, 0, 100) ? g.infamy : 0,
    drink: modifierData.drinks.some((d) => d.id === g.drink) ? g.drink : 'hot',
    forceSunday: g.mode === 'sandbox' && g.forceSunday === true,
    // Added after version 2 shipped; older saves simply start the town afresh.
    saturation: number(g.saturation, 0, 100) ? g.saturation : 0,
    townShows: number(g.townShows, 0, 100) ? Math.floor(g.townShows) : 0,
    town: typeof g.town === 'string' ? g.town.slice(0, 40) : '',
    history: historyFrom(g.history),
    // Added after version 3 shipped; older saves have no star and no After-Show.
    headliner: performers.some((p) => p.id === g.headliner) ? g.headliner : '',
    afterShow: g.afterShow === true,
    career: careerFrom(g.career, g.cash),
    news: 'Welcome back. The wagons are where you left them.',
  });
  if (acts.some((a) => a.id === g.actId)) state.show.actId = g.actId;
  const time = number(file.lighting?.time, 0, 1) ? file.lighting.time : DEFAULT_LIGHTING.time;
  return { state, lighting: { time, grid: file.lighting?.grid === true } };
}

/** `fresh` is true when this device has never held a show. */
export function load(): { state: GameState; lighting: Lighting; fresh: boolean } {
  let text: string | null = null;
  try {
    text = localStorage.getItem(KEY);
    if (text) {
      const read = deserialize(text);
      // Keep a copy of a save from before the career existed.
      if ((JSON.parse(text) as { version: number }).version < VERSION) localStorage.setItem(`${KEY}.v2`, text);
      return { ...read, fresh: false };
    }
  } catch (error) {
    console.warn('Starting a new game:', error);
    try {
      // Keep the unreadable save: the next write replaces the original.
      if (text) localStorage.setItem(`${KEY}.bak`, text);
    } catch {
      // Storage is full or blocked; nothing more to do.
    }
  }
  return { state: newGame(), lighting: { ...DEFAULT_LIGHTING }, fresh: text === null };
}

export function store(state: GameState, lighting: Lighting): void {
  try {
    localStorage.setItem(KEY, serialize(state, lighting));
  } catch {
    // Private browsing or a full disk: the game carries on unsaved.
  }
}
