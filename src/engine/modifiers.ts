/** Every campaign and town rule in one place. Pure: reads the game, changes nothing. */
import { campaigns, modifierData } from '../data';
import type { Act, Condition, Weather } from '../data/types';
import type { GameState } from './types';

export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** The show moves to a new town, with new rules, after this many shows. */
export const SHOWS_PER_TOWN = 3;

export const campaignOf = (s: GameState) => campaigns.find((c) => c.id === s.campaignId) ?? campaigns[0]!;

export const weatherOf = (s: GameState): Weather => {
  const list = campaignOf(s).weather;
  return list.find((w) => w.id === s.weatherId) ?? list[0]!;
};

export const conditionOf = (s: GameState): Condition => modifierData.conditions[weatherOf(s).condition] ?? modifierData.conditions.fair!;

export const isSunday = (s: GameState) => s.forceSunday || s.day % 7 === 6;
/** Blue laws bite on Sundays, where the country has them. */
export const blueLaw = (s: GameState) => s.forceSunday || (campaignOf(s).rules.blueLaws && s.day % 7 === 6);

const tagged = (act: Act, tag: string) => act.tags.includes(tag);
export const actBanned = (s: GameState, act: Act) => s.noAnimals && tagged(act, 'animal');
export const actRisksFine = (s: GameState, act: Act) => blueLaw(s) && tagged(act, 'loud');
/** Without animals the town turns to the air and the oddities. */
export const actDraw = (s: GameState, act: Act) => (s.noAnimals && (tagged(act, 'aerial') || tagged(act, 'oddity')) ? 1.5 : 1);

/** Multiplier on how many folks come. */
export function crowdFactor(s: GameState): number {
  const ordinances = campaignOf(s).ordinances.reduce((n, o) => (n * o.crowdPct) / 100, 1);
  return ordinances * (weatherOf(s).crowdPct / 100) * (s.rival ? 0.75 : 1) * (1 - s.infamy / 250);
}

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
  if (weather.condition !== 'fair') {
    const effects = [
      condition.move < 1 && 'slow going',
      condition.repair < 1 && 'slow rigging',
      condition.oil > 1 && 'lamps burn more oil',
      condition.drink === 'hot' && 'folks want cider and coffee',
      condition.drink === 'cold' && 'folks want pink lemonade',
    ].filter(Boolean);
    list.push({ id: 'weather', label: weather.name, detail: `${effects.join(', ')}.` });
  }
  if (s.noAnimals) list.push({ id: 'animals', label: 'No Animals', detail: 'animal acts and the menagerie are shut. Aerialists and oddities draw better.' });
  if (blueLaw(s)) list.push({ id: 'sunday', label: 'Sunday Law', detail: 'loud acts risk a fine.' });
  if (s.rival) list.push({ id: 'rival', label: 'Rival Bills', detail: 'another show has posted the town. A quarter fewer folks come.' });
  if (s.infamy >= 20) list.push({ id: 'press', label: 'Bad Press', detail: `the papers keep folks away (heat ${Math.round(s.infamy)}).` });
  return list;
}

/** Called after each show: a new day, and every few shows a new town. */
export function nextDay(s: GameState): void {
  s.day += 1;
  s.infamy = Math.max(0, s.infamy - 3);
  // Sandbox keeps whatever the switches say.
  if (s.mode === 'sandbox') return;
  const campaign = campaignOf(s);
  let roll = Math.random() * campaign.weather.reduce((n, w) => n + w.weight, 0);
  s.weatherId = (campaign.weather.find((w) => (roll -= w.weight) <= 0) ?? campaign.weather[0]!).id;
  if (s.day % SHOWS_PER_TOWN !== 0) return;
  s.noAnimals = Math.random() < campaign.rules.noAnimalsChance;
  s.rival = Math.random() < campaign.rules.rivalChance;
}
