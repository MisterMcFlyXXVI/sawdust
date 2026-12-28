/** The continuous simulation. Pure game logic: no drawing, no DOM. */
import { acts, roustabouts, tiers } from '../data';
import { distance, GATE, isFree, LOT, typeOf } from './grid';
import { beside, findPath, near } from './pathfinding';
import { actBanned, actDraw, actRisksFine, conditionOf, crowdFactor, brewPerMinute, earlyTier, fineFor, nextDay, paceOf, stallDemand, weatherOf } from './modifiers';
import { starDrain, starLiked, starOf, starOn } from './performers';
import { afterShowOpen, afterShowTake } from './spectacle';
import { crewMember } from './state';
import { has, headline, houseShare, ordinancesOf, stopOf } from './tour';
import type { Crew, GameState, GridPoint, Guest, Placed, Walker } from './types';

export const DOORS_SECONDS = 30;
export const READY = 55;

const clamp = (v: number) => Math.min(100, Math.max(0, v));
const pick = <T>(list: T[]): T | undefined => list[Math.floor(Math.random() * list.length)];
const ofKind = (s: GameState, kind: string) => s.structures.filter((p) => typeOf(p.type).kind === kind);
const bigTop = (s: GameState) => ofKind(s, 'show')[0];

export const tierOf = (s: GameState) => tiers[s.tier - 1] ?? tiers[0]!;
/** Kerosene or carbon, per lamp post, per minute, in fair weather. */
export const OIL_PER_LAMP = 0.15;
export const oilPerMinute = (s: GameState) => ofKind(s, 'light').length * OIL_PER_LAMP * conditionOf(s).oil;

/** Adjacency hook: a stall close to the booth or big top sells half as much again. */
export function stallBonus(s: GameState, stall: Placed): number {
  const hubs = [...ofKind(s, 'ticket'), ...ofKind(s, 'show')];
  return hubs.some((hub) => distance(hub, stall) <= 5) ? 1.5 : 1;
}

export function readiness(s: GameState): number {
  const caller = s.crew.some((c) => c.role === 'ringmaster') ? 8 : 0;
  return clamp((s.rigging + s.canvas) / 2 + caller + (starOn(s)?.readiness ?? 0));
}

/** The whole payroll per minute, before any Winter Quarters or trophy discount. */
export const wagesOf = (s: GameState) =>
  s.crew.reduce((n, c) => n + (roustabouts.find((r) => r.id === c.role)?.wagePerMinute ?? 0), starOf(s)?.wagePerMinute ?? 0);

export function walk(walker: Walker, dt: number, speed: number): boolean {
  let budget = speed * dt;
  while (budget > 0) {
    const next = walker.path[0];
    if (!next) return true;
    const dx = next.col + 0.5 - walker.x;
    const dy = next.row + 0.5 - walker.y;
    const length = Math.hypot(dx, dy);
    // Screen-space direction of an isometric step is (dx - dy).
    if (Math.abs(dx - dy) > 0.05) walker.facingLeft = dx - dy < 0;
    if (length <= budget) {
      walker.x = next.col + 0.5;
      walker.y = next.row + 0.5;
      walker.path.shift();
      budget -= length;
    } else {
      walker.x += (dx / length) * budget;
      walker.y += (dy / length) * budget;
      budget = 0;
    }
  }
  return walker.path.length === 0;
}

const cellOf = (w: Walker): GridPoint => ({ col: Math.floor(w.x), row: Math.floor(w.y) });

function send(s: GameState, walker: Walker, goal: (p: GridPoint) => boolean): boolean {
  const path = findPath(s.structures, cellOf(walker), goal);
  if (path) walker.path = path;
  return path !== null;
}

function leave(s: GameState, guest: Guest): void {
  guest.state = 'leaving';
  if (!send(s, guest, near(GATE))) guest.path = [];
}

/** After the ticket window: maybe a stall, otherwise straight to the big top. */
function enter(s: GameState, guest: Guest): void {
  const stalls = [...ofKind(s, 'concession'), ...ofKind(s, 'attraction')];
  const stall = pick(stalls);
  if (stall && Math.random() < 0.65 && send(s, guest, beside(stall))) {
    guest.state = 'at_stall';
    const sale = typeOf(stall.type).kind === 'concession' ? 0.15 : 0.1;
    s.cash += sale * stallBonus(s, stall) * stallDemand(s, stall.type);
    guest.timer = 2 + Math.random() * 3;
    return;
  }
  watch(s, guest);
}

function watch(s: GameState, guest: Guest): void {
  const tent = bigTop(s);
  if (tent && send(s, guest, beside(tent))) guest.state = 'watching';
  else leave(s, guest);
}

function stepGuests(s: GameState, dt: number): void {
  const booth = ofKind(s, 'ticket')[0];
  const crowd = crowdFactor(s);
  const pace = paceOf(s);

  s.spawnTimer -= dt;
  if (s.spawnTimer <= 0) {
    s.spawnTimer = 1 / ((0.25 + s.buzz / 100) * crowd);
    if (s.guests.length < tierOf(s).guestCap * crowd) {
      const guest: Guest = {
        id: s.nextId++, look: Math.floor(Math.random() * 6), state: 'arriving', timer: 40,
        x: GATE.col + 0.5, y: GATE.row + 0.5, path: [], facingLeft: true,
      };
      if (!booth || !send(s, guest, beside(booth))) {
        s.reputation = clamp(s.reputation - 0.2);
        s.news = booth ? 'Folks cannot reach the ticket window.' : 'No ticket booth! Folks are turning back.';
      } else s.guests.push(guest);
    }
  }

  s.serveTimer -= dt;
  const queue = s.guests.filter((g) => g.state === 'queueing');
  if (s.serveTimer <= 0 && queue[0]) {
    s.serveTimer = 1.2;
    // A young outfit pays half the ordinance's cut.
    const tax = ordinancesOf(s).reduce((n, o) => n + o.ticketTaxPct, 0) / (earlyTier(s) ? 200 : 100);
    s.cash += tierOf(s).ticketPrice * (1 - tax) * (has(s, 'gilded_wagon') ? 1.05 : 1);
    enter(s, queue[0]);
  }

  for (const guest of s.guests) {
    const arrived = walk(guest, dt, 1.5 * pace);
    if (guest.state === 'arriving' && arrived) guest.state = 'queueing';
    else if (guest.state === 'queueing') {
      guest.timer -= dt;
      if (guest.timer <= 0) {
        s.reputation = clamp(s.reputation - 0.3);
        leave(s, guest);
      }
    } else if (guest.state === 'at_stall' && arrived) {
      guest.timer -= dt;
      if (guest.timer <= 0) {
        if (Math.random() < 0.5 && s.litter.length < 25) s.litter.push({ id: s.nextId++, ...cellOf(guest) });
        watch(s, guest);
      }
    }
  }
  s.guests = s.guests.filter((g) => !(g.state === 'leaving' && g.path.length === 0));
}

function stepShow(s: GameState, dt: number): void {
  const show = s.show;
  if (!bigTop(s)) {
    show.phase = 'doors';
    show.timer = DOORS_SECONDS;
    return;
  }
  show.timer -= dt;
  if (show.timer > 0) return;

  if (show.phase === 'doors' && readiness(s) < READY) {
    show.phase = 'late';
    show.timer = 10;
    s.career.visit.late += 1;
    s.news = 'The act is running late!';
  } else if (show.phase !== 'performing') {
    show.phase = 'performing';
    show.timer = 14;
    s.news = 'The show is on!';
  } else {
    const audience = s.guests.filter((g) => g.state === 'watching').length;
    playAct(s);
    for (const guest of s.guests.filter((g) => g.state === 'watching')) leave(s, guest);
    const wear = weatherOf(s).wearPct / 100;
    s.rigging = clamp(s.rigging - 25 * wear);
    s.canvas = clamp(s.canvas - 20 * wear);
    show.phase = 'doors';
    show.timer = DOORS_SECONDS;
    if (nextDay(s, audience)) s.news = 'This town is played out. Time to strike the tents!';
  }
}

function playAct(s: GameState): void {
  const show = s.show;
  const act = acts.find((a) => a.id === show.actId) ?? acts[0]!;
  const audience = s.guests.filter((g) => g.state === 'watching').length;
  if (audience === 0) return;
  if (actBanned(s, act)) {
    show.lastApplause = 'lukewarm';
    if (!earlyTier(s)) s.reputation = clamp(s.reputation - 1);
    s.news = `No animals in this town: the ${act.name} stays in the wagons.`;
    return;
  }
  // Tier parity: a stale act, or one too big for the outfit, falls flat.
  const good = readiness(s) >= READY && act.tier <= s.tier && act.tier >= s.tier - 1;
  const favourite = act.tags.some((tag) => stopOf(s).likes.includes(tag));
  const draw = actDraw(s, act) * (favourite ? 1.25 : 1);
  const visit = s.career.visit;
  visit.house = Math.max(visit.house, houseShare(s, audience));
  show.lastApplause = good ? 'thunderous' : 'lukewarm';
  s.reputation = clamp(s.reputation + (good ? 3 * draw + (has(s, 'elephant_gate') ? 1 : 0) : -2));
  s.buzz = clamp(s.buzz + (good ? 12 * draw : -8));
  if (good) s.cash += audience * 0.25 * draw;
  // A beloved old act still pleases, even from an outfit that has outgrown it.
  if (favourite && readiness(s) >= READY && act.tier <= s.tier) visit.favourite += 1;
  const star = starOn(s);
  const drain = star ? starDrain(s) : 0;
  if (star) {
    if (drain) s.reputation = clamp(s.reputation - drain);
    else if (good) {
      s.reputation = clamp(s.reputation + star.prestige);
      if (starLiked(s)) s.cash += audience * 0.1;
    }
  }
  // The After-Show sells to whoever will stay for more; Sunday law sends them home.
  if (s.afterShow && afterShowOpen(s) && !actRisksFine(s, act)) {
    const take = afterShowTake(s, audience, good, tierOf(s).ticketPrice);
    s.cash += take;
    visit.after += take;
    if (!good && take > 0) s.reputation = clamp(s.reputation - 0.5);
  }
  s.news = good ? `${act.name}: thunderous applause!` : `${act.name}: lukewarm applause.`;
  if (good) {
    visit.thunder += 1;
    headline(s, `${act.name.toUpperCase()} BRINGS DOWN THE HOUSE`, audience * draw);
  } else headline(s, `FOLKS YAWN AT THE ${act.name.toUpperCase()}`, -audience / 2);
  if (drain) s.news = `The ${star!.name.toLowerCase()} is too grand for this outfit. Folks feel oversold.`;
  if (actRisksFine(s, act) && Math.random() < 0.7) {
    if (s.mode === 'sandbox') {
      s.news = 'Sunday law! The constable would have fined you.';
      return;
    }
    const fine = fineFor(s);
    s.cash -= fine;
    visit.fines += 1;
    headline(s, 'CONSTABLE HAULS SHOWMAN BEFORE THE BENCH', -30);
    s.infamy = clamp(s.infamy + (earlyTier(s) ? 10 : 20));
    s.news = fine > 0 ? `Sunday law! The constable fines the show $${fine}.` : 'Sunday law! The constable lets you off with a warning.';
  }
}

/** Wander to a random free cell inside the patrol zone. */
function patrol(s: GameState, crew: Crew, dt: number): void {
  crew.state = 'patrol';
  if (!walk(crew, dt, 1.2 * paceOf(s))) {
    crew.anim = 'walk';
    return;
  }
  crew.anim = 'idle';
  crew.timer -= dt;
  if (crew.timer > 0) return;
  crew.timer = 1.5 + Math.random() * 3;
  const { col, row, radius } = crew.zone;
  const cells: GridPoint[] = [];
  for (let c = col - radius; c <= col + radius; c++) {
    for (let r = row - radius; r <= row + radius; r++) {
      if (isFree(s.structures, c, r)) cells.push({ col: c, row: r });
    }
  }
  const target = pick(cells) ?? { col: LOT - 2, row: LOT - 2 };
  send(s, crew, near(target));
}

/** Walk to a job; true once there and working. */
function attend(s: GameState, crew: Crew, dt: number, goal: (p: GridPoint) => boolean): boolean {
  if (crew.path.length === 0 && !goal(cellOf(crew)) && !send(s, crew, goal)) {
    patrol(s, crew, dt);
    return false;
  }
  crew.state = 'task';
  if (!walk(crew, dt, 1.6 * paceOf(s))) {
    crew.anim = 'walk';
    return false;
  }
  crew.anim = 'work';
  return true;
}

function stepCrew(s: GameState, dt: number): void {
  const tent = bigTop(s);
  const haste = (s.mode === 'winter_quarters' ? 2 : 1) * conditionOf(s).repair * (has(s, 'rigging_loft') ? 1.15 : 1);
  for (const crew of s.crew) {
    if (crew.role === 'bouncer' && s.ruckus) {
      if (attend(s, crew, dt, near(s.ruckus, 1))) {
        s.ruckus.progress += dt;
        if (s.ruckus.progress >= 3) {
          s.ruckus = null;
          s.reputation = clamp(s.reputation + 1);
          s.news = 'The bouncer settled the Rube.';
        }
      }
      crew.state = 'alert';
    } else if (crew.role === 'rigger' && tent && s.rigging < 95) {
      if (attend(s, crew, dt, beside(tent))) s.rigging = clamp(s.rigging + 0.8 * haste * dt);
    } else if (crew.role === 'canvas_crew' && tent && s.canvas < 95) {
      if (attend(s, crew, dt, beside(tent))) s.canvas = clamp(s.canvas + 0.7 * haste * dt);
    } else if (crew.role === 'ringmaster' && tent && s.show.phase !== 'performing' && s.mode !== 'winter_quarters') {
      if (attend(s, crew, dt, near(crew.zone, crew.zone.radius))) s.buzz = clamp(s.buzz + 0.25 * dt);
    } else if (crew.role === 'sweeper' && s.litter.length > 0) {
      let target = s.litter.find((l) => l.id === crew.litterId);
      if (!target) {
        // Litter inside the patrol zone comes first.
        const score = (l: GridPoint) =>
          Math.hypot(l.col - crew.x, l.row - crew.y) +
          (Math.max(Math.abs(l.col - crew.zone.col), Math.abs(l.row - crew.zone.row)) > crew.zone.radius ? 20 : 0);
        target = [...s.litter].sort((a, b) => score(a) - score(b))[0]!;
        crew.litterId = target.id;
        crew.path = [];
        crew.timer = 1.5;
      }
      if (!isFree(s.structures, target.col, target.row)) s.litter = s.litter.filter((l) => l !== target);
      else if (attend(s, crew, dt, near(target))) {
        crew.timer -= dt;
        if (crew.timer <= 0) {
          s.litter = s.litter.filter((l) => l !== target);
          crew.litterId = null;
        }
      }
    } else {
      patrol(s, crew, dt);
    }
  }
}

function stepRuckus(s: GameState, dt: number): void {
  if (s.ruckus) {
    s.ruckus.timer -= dt;
    if (s.ruckus.timer <= 0) {
      s.ruckus = null;
      s.career.visit.brawls += 1;
      headline(s, 'RIOT AT THE CIRCUS LOT', -40);
      s.reputation = clamp(s.reputation - 6);
      s.buzz = clamp(s.buzz - 5);
      if (s.mode !== 'sandbox') s.infamy = clamp(s.infamy + (earlyTier(s) ? 5 : 10));
      s.news = 'The brawl spread. Folks went home sore.';
    }
    return;
  }
  const victim = pick(s.guests.filter((g) => g.state !== 'leaving'));
  if (victim && Math.random() < 0.0004 * s.guests.length * dt) {
    s.ruckus = { ...cellOf(victim), timer: 14, progress: 0 };
    s.news = 'Hey, Rube!';
  }
}

/** The headliner strolls by the big top and takes the ring when the show is on. */
function stepStar(s: GameState, dt: number): void {
  const info = starOf(s);
  if (!info) {
    s.star = null;
    return;
  }
  if (s.star?.role !== info.id) s.star = crewMember(info.id, [5, 6, 2]);
  const star = s.star;
  const tent = bigTop(s);
  if (tent && starOn(s) && s.show.phase === 'performing' && s.mode !== 'winter_quarters') attend(s, star, dt, beside(tent));
  else patrol(s, star, dt);
}

/** Advances the game by `dt` seconds (already scaled by the speed control). */
export function simulationTick(s: GameState, dt: number): void {
  if (dt <= 0) return;
  s.elapsed += dt;

  const wages = wagesOf(s);
  if (s.mode !== 'sandbox') {
    s.cash = Math.max(0, s.cash - (wages / 60) * (s.mode === 'winter_quarters' ? 0.5 : 1) * (has(s, 'golden_spike') ? 0.9 : 1) * dt - ((oilPerMinute(s) + (s.mode === 'winter_quarters' ? 0 : brewPerMinute(s))) / 60) * dt);
  }

  if (s.mode !== 'winter_quarters') {
    stepGuests(s, dt);
    stepShow(s, dt);
    stepRuckus(s, dt);
    // Buzz fades; litter drags reputation down.
    s.buzz = clamp(s.buzz + (10 - s.buzz) * 0.004 * dt);
    s.reputation = clamp(s.reputation - Math.max(0, s.litter.length - 6) * 0.02 * dt);
  }
  else s.career.seasonClock += dt;
  stepCrew(s, dt);
  stepStar(s, dt);
}
