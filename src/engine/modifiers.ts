/** Every campaign and town rule in one place. Pure: reads the game, changes nothing. */
import { modifierData, tiers } from '../data';
import { campaignOf, has, newVisit, ordinancesOf, seasonOf, stopOf } from './tour';
import { starCrowd } from './performers';
export { campaignOf };
import type { Act, Condition, Weather } from '../data/types';
import { typeOf } from './grid';
import type { GameState } from './types';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** A town gets at least this many shows, and never more than the second figure. */
export const TOWN_SHOWS = [2, 10] as const;
/** Fees and fines by tier, as a share of the Tier 3 figure. */
const FEE_SCALE = [0.35, 0.5, 1, 1.25, 1.5, 1.8, 2.1, 2.5];
/** A young outfit is never fined below this, so it can still rebuild. */
const RESERVE = 30;
/** Coal for the urn or ice for the tub, per minute. */
const BREW_PER_MINUTE = 0.6;

const free = (s: GameState) => s.mode === 'sandbox';
export const earlyTier = (s: GameState) => s.tier <= 2;

export const weatherOf = (s: GameState): Weather => {
  const list = campaignOf(s).weather;
  return list.find((w) => w.id === s.weatherId) ?? list[0]!;
};

const SEASON_CONDITION = { Spring: 'mud', Summer: 'fair', Autumn: 'fair', Winter: 'snow' } as const;
/** Winter Quarters follows the season; a town follows its weather. */
export const skyOf = (s: GameState): string => (s.mode === 'winter_quarters' ? SEASON_CONDITION[seasonOf(s)] : weatherOf(s).condition);
export const conditionOf = (s: GameState): Condition => modifierData.conditions[skyOf(s)] ?? modifierData.conditions.fair!;

export const isSunday = (s: GameState) => s.forceSunday || s.day % 7 === 6;
/** Blue laws bite on Sundays, where the country has them. */
export const blueLaw = (s: GameState) => (free(s) ? s.forceSunday : campaignOf(s).rules.blueLaws && s.day % 7 === 6);

const tagged = (act: Act, tag: string) => act.tags.includes(tag);
export const actBanned = (s: GameState, act: Act) => s.noAnimals && tagged(act, 'animal');
export const actRisksFine = (s: GameState, act: Act) => blueLaw(s) && tagged(act, 'loud');
/** Without animals the town turns to the air and the oddities. */
export const actDraw = (s: GameState, act: Act) => (s.noAnimals && (tagged(act, 'aerial') || tagged(act, 'oddity')) ? 1.5 : 1);

/** Multiplier on how many folks come. */
export function crowdFactor(s: GameState): number {
  const ordinances = ordinancesOf(s).reduce((n, o) => (n * o.crowdPct) / 100, 1);
  const rival = s.rival ? (earlyTier(s) ? 0.85 : 0.75) : 1;
  const press = 1 - s.infamy / (earlyTier(s) ? 400 : 250);
  const wornOut = free(s) ? 1 : 1 - Math.max(0, s.saturation - 60) / 100;
  return ordinances * (weatherOf(s).crowdPct / 100) * rival * press * wornOut * starCrowd(s);
}

/** How many different stalls and shows earn besides the gate. */
export const revenueStreams = (s: GameState) =>
  new Set(s.structures.filter((p) => ['concession', 'attraction'].includes(typeOf(p.type).kind)).map((p) => p.type)).size;

/** Officials charge what an outfit looks able to pay: its tier and its stalls. */
export const feeFor = (s: GameState, base: number) =>
  Math.round(base * (FEE_SCALE[s.tier - 1] ?? 1) * (1 + 0.1 * Math.max(0, revenueStreams(s) - 1)));

/** Pasting and treating, less the Paste Shed's saving. */
export const townFee = (s: GameState, base: number) => Math.round(feeFor(s, base) * (has(s, 'paste_shed') ? 0.75 : 1));

/** A Sunday fine, never more than the till can bear. */
export function fineFor(s: GameState): number {
  const spare = earlyTier(s) ? Math.max(0, s.cash - RESERVE) * 0.25 : s.cash * 0.2;
  return Math.min(feeFor(s, 20), Math.floor(spare));
}

const hasWagon = (s: GameState) => s.structures.some((p) => p.type === 'wagon');
/** The wagon is pouring what the weather calls for. */
export const drinkSuits = (s: GameState) => hasWagon(s) && conditionOf(s).drink === s.drink;
/** Walking speed. The right cup wins back half of what the weather takes. */
export const paceOf = (s: GameState) => {
  const { move } = conditionOf(s);
  return drinkSuits(s) ? move + (1 - move) / 2 : move;
};
/** Hot drinks always burn coal; lemonade only needs ice when folks want it cold. */
export const brewPerMinute = (s: GameState) =>
  hasWagon(s) && (s.drink === 'hot' || conditionOf(s).drink === 'cold') ? BREW_PER_MINUTE : 0;

/** How close the town is to being played out; 100 packs up the wagons. */
export const townPressure = (s: GameState) => s.saturation + Math.max(0, s.infamy - 30) * 0.6 + Math.max(0, 25 - s.buzz) * 1.2;

/** Multiplier on what one visit to a stall is worth. */
export function stallDemand(s: GameState, type: string): number {
  if (type === 'menagerie') return s.noAnimals ? 0 : 1;
  if (type === 'sideshow_tent') return s.noAnimals ? 1.4 : 1;
  const wanted = conditionOf(s).drink;
  if (type !== 'wagon' || !wanted) return 1;
  return wanted === s.drink ? 1.7 : 0.5;
}

export interface Notice {
  id: string;
  label: string;
  detail: string;
}

/** What the placard strip and the ledger say is in force right now. */
export function notices(s: GameState): Notice[] {
  const weather = weatherOf(s);
  const condition = conditionOf(s);
  const list: Notice[] = [];
  if (s.mode === 'winter_quarters') {
    const season = seasonOf(s);
    const detail = { Spring: 'mud underfoot and slow rigging.', Summer: 'long easy days for mending.', Autumn: 'the paint dries slow and the leaves come down.', Winter: 'snow on the lot and slow mending.' }[season];
    return [{ id: 'weather', label: season, detail }];
  }
  if (weather.condition !== 'fair') {
    const effects = [
      condition.move < 1 && 'slow going',
      condition.repair < 1 && 'slow rigging',
      condition.oil > 1 && 'lamps burn more oil',
      condition.drink === 'hot' && 'folks want cider and coffee',
      condition.drink === 'cold' && 'folks want pink lemonade',
      condition.move < 1 && drinkSuits(s) && 'your wagon is winning back half the pace',
    ].filter(Boolean);
    list.push({ id: 'weather', label: weather.name, detail: `${effects.join(', ')}.` });
  }
  if (s.noAnimals) list.push({ id: 'animals', label: 'No Animals', detail: 'animal acts and the menagerie are shut. Aerialists and oddities draw better.' });
  if (blueLaw(s)) list.push({ id: 'sunday', label: 'Sunday Law', detail: 'loud acts risk a fine.' });
  if (s.rival) list.push({ id: 'rival', label: 'Rival Bills', detail: 'another show has posted the town, and fewer folks come.' });
  if (s.infamy >= 20) list.push({ id: 'press', label: 'Bad Press', detail: `the papers keep folks away (heat ${Math.round(s.infamy)}).` });
  if (!free(s) && s.saturation >= 70) list.push({ id: 'played', label: 'Town Played Out', detail: 'folks have seen it, and fewer come. Strike the tents when you are ready.' });
  return list;
}

/** The town has had all it wants of this show. */
export const playedOut = (s: GameState) =>
  s.mode === 'campaigns' && s.townShows >= TOWN_SHOWS[0] && (s.townShows >= TOWN_SHOWS[1] || townPressure(s) >= 100);

export function rollWeather(s: GameState): void {
  const own = stopOf(s).weather;
  const list = campaignOf(s).weather.filter((w) => own[w.id]);
  let roll = Math.random() * list.reduce((n, w) => n + own[w.id]!, 0);
  s.weatherId = (list.find((w) => (roll -= own[w.id]!) <= 0) ?? list[0]!).id;
}

/** New ground: a fresh crowd, new rules and its own weather. */
export function newTown(s: GameState): void {
  s.saturation = 0;
  s.townShows = 0;
  s.career.visit = newVisit(s.cash);
  // Sandbox keeps whatever the switches say.
  if (free(s)) return;
  const campaign = campaignOf(s);
  rollWeather(s);
  s.infamy = Math.round(s.infamy / 2);
  s.noAnimals = Math.random() < campaign.rules.noAnimalsChance;
  // A town that offers the parade ribbon always has a parade to beat.
  s.rival = stopOf(s).ribbons.includes('beat_parade') || Math.random() < campaign.rules.rivalChance;
}

/**
 * Called after each show. A full house wears a town out faster and a loud buzz
 * holds it. Returns true once the town is played out; the player strikes the tents.
 */
export function nextDay(s: GameState, audience = 0): boolean {
  s.day += 1;
  if (free(s)) return false;
  s.infamy = Math.max(0, s.infamy - 3);
  rollWeather(s);
  const house = Math.min(1, audience / (tiers[s.tier - 1]?.guestCap ?? 14));
  s.townShows += 1;
  s.saturation = Math.min(100, s.saturation + (12 + 14 * house) * (s.buzz >= 60 ? 0.7 : 1));
  return playedOut(s);
}
