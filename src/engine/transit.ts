/**
 * The move between towns. A journey is kept apart from the game until the train
 * arrives, so turning back (or closing the page) leaves the show as it was.
 */
import { routeData } from '../data';
import type { RouteOption } from '../data/types';
import { feeFor, newTown, weatherOf } from './modifiers';
import { campaignOf, has, isFinale, nextStops, ribbonKey, ribbonMet, stopKey, stopOf } from './tour';
import { crewMember } from './state';
import { DOORS_SECONDS, readiness } from './simulationTick';
import type { GameState } from './types';

export interface Journey {
  phase: 'rolling' | 'arrived';
  /** 0 = pulling out, 1 = at the next town. */
  progress: number;
  from: string;
  to: string;
  /** Index of the destination in the campaign. */
  toIndex: number;
  /** Ribbons won by leaving the last town, filled on arrival. */
  awards: string[];
  /** Stopovers still ahead, in order, with the mileage where each happens. */
  ahead: { at: number; id: string }[];
  /** The stopover waiting for an answer; the train stands while it is set. */
  halted: string | null;
  /** What the stopovers have done so far, applied on arrival. */
  delta: { cash: number; buzz: number; infamy: number; reputation: number; rigging: number; canvas: number; days: number };
  rival: boolean | null;
  log: string[];
}

export const eventOf = (id: string) => routeData.events.find((e) => e.id === id);
export const townName = (s: GameState) => stopOf(s).name;

/** Sandbox may roll out at any time; a paying town wants at least one show first. */
export const canStrike = (s: GameState) => s.mode === 'sandbox' || (s.mode === 'campaigns' && s.townShows >= 1);

/** What "leave a good deal richer" means for an outfit of this size. */
export const payingGain = (s: GameState) => feeFor(s, 40);
/** The ribbons on offer here and how each stands right now. */
export const ribbonsHere = (s: GameState) =>
  stopOf(s).ribbons.map((id) => ({
    id,
    won: s.career.ribbons.includes(ribbonKey(s, id)),
    met: ribbonMet(s, id, readiness(s), payingGain(s)),
  }));

/** Judges the town being left. Only a paying tour counts. */
function leaveTown(s: GameState): string[] {
  if (s.mode !== 'campaigns' || s.townShows < 1) return [];
  const c = s.career;
  const awards = ribbonsHere(s).filter((r) => r.met && !r.won).map((r) => r.id);
  c.ribbons.push(...awards.map((id) => ribbonKey(s, id)));
  if (!c.played.includes(stopKey(s))) c.played.push(stopKey(s));
  if (isFinale(s) && !c.toursDone.includes(s.campaignId)) c.toursDone.push(s.campaignId);
  return awards;
}

export function planJourney(s: GameState, to?: number, random = Math.random): Journey {
  // Only a branch of the line may be boarded; Sandbox goes where it likes.
  const open = nextStops(s);
  const toIndex = to !== undefined && campaignOf(s).stops[to] && (s.mode === 'sandbox' || open.includes(to)) ? to : open[0]!;
  const pool = routeData.events.map((e) => e.id);
  const ahead = routeData.stopovers.map((at) => ({ at, id: pool.splice(Math.floor(random() * pool.length), 1)[0]! }));
  return {
    phase: 'rolling', progress: 0, from: townName(s), to: campaignOf(s).stops[toIndex]!.name, toIndex, awards: [], ahead, halted: null,
    delta: { cash: 0, buzz: 0, infamy: 0, reputation: 0, rigging: 0, canvas: 0, days: 0 },
    rival: null, log: [],
  };
}

/** Rolls the train on. Returns true when something changed that the screen must show. */
export function rollJourney(j: Journey, dt: number): boolean {
  if (j.phase !== 'rolling' || j.halted || dt <= 0) return false;
  const next = j.ahead[0];
  j.progress = Math.min(1, j.progress + dt / routeData.seconds);
  if (next && j.progress >= next.at) {
    j.progress = next.at;
    j.halted = next.id;
    j.ahead.shift();
    return true;
  }
  return j.progress >= 1;
}

export const optionCost = (s: GameState, option: RouteOption) => (option.cost ? feeFor(s, option.cost) : 0);
/** Every stopover has a free way out, so an empty till never strands the train. */
export const canChoose = (s: GameState, j: Journey, option: RouteOption) =>
  s.mode === 'sandbox' || optionCost(s, option) === 0 || s.cash + j.delta.cash >= optionCost(s, option);

export function choose(s: GameState, j: Journey, optionId: string): boolean {
  const event = j.halted ? eventOf(j.halted) : undefined;
  const option = event?.options.find((o) => o.id === optionId);
  if (!event || !option || !canChoose(s, j, option)) return false;
  j.delta.cash -= optionCost(s, option);
  for (const key of ['buzz', 'infamy', 'reputation', 'rigging', 'canvas', 'days'] as const) j.delta[key] += option[key] ?? 0;
  if (option.rival !== undefined) j.rival = option.rival;
  j.log.push(`${event.title}: ${option.label}.`);
  j.halted = null;
  return true;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));
export const HISTORY_LENGTH = 12;

/** Unloads on the new lot. This is the only place a journey touches the game. */
export function arrive(s: GameState, j: Journey): void {
  const shows = s.townShows;
  const sandbox = s.mode === 'sandbox';
  j.phase = 'arrived';
  j.progress = 1;

  const left = { town: townName(s), date: stopOf(s).date, weather: weatherOf(s).name, headline: s.career.visit.headline?.text };
  j.awards = leaveTown(s);
  if (shows) s.history = [{ ...left, day: s.day, shows, ribbons: j.awards }, ...s.history].slice(0, HISTORY_LENGTH);

  s.day += 1 + j.delta.days;
  s.stopIndex = j.toIndex;
  newTown(s);
  s.town = j.to;
  if (has(s, 'ribbon_board')) s.buzz = clamp(s.buzz + 3);

  s.buzz = clamp(s.buzz + j.delta.buzz);
  s.reputation = clamp(s.reputation + j.delta.reputation);
  s.rigging = clamp(s.rigging + j.delta.rigging);
  s.canvas = clamp(s.canvas + j.delta.canvas);
  if (!sandbox) {
    s.cash = Math.max(0, s.cash + j.delta.cash);
    s.infamy = clamp(s.infamy + j.delta.infamy);
    if (j.rival !== null) s.rival = j.rival;
  }
  // Money won or lost on the line is not the town's doing.
  s.career.visit.cash = s.cash;

  s.guests = [];
  s.litter = [];
  s.ruckus = null;
  s.star = null;
  s.crew = s.crew.map((c) => crewMember(c.role, [c.zone.col, c.zone.row, c.zone.radius]));
  s.show.phase = 'doors';
  s.show.timer = DOORS_SECONDS;
  s.spawnTimer = 1;
  s.news = `Unloaded at ${j.to}. Doors open!`;
}
