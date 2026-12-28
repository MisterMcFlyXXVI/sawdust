/** Holds the live game and every player action. The HUD subscribes; the renderer reads. */
import { campaigns, modifierData, performers, roustabouts, tiers } from '../data';
import { cue } from '../audio/sound';
import { paradeBuzz, paradeFee, paradeReady } from './spectacle';
import { covers, fits, GATE, typeOf } from './grid';
import { beside, findPath } from './pathfinding';
import { DOORS_SECONDS, simulationTick, walk } from './simulationTick';
import { load, store, type Lighting } from './save';
import { crewMember, newGame } from './state';
import { isSunday, rollWeather, townFee } from './modifiers';
import { endlessOpen, newVisit, stopOf } from './tour';
import { cleanName } from './names';
import { arrive, canStrike, choose, planJourney, rollJourney, type Journey } from './transit';
import type { GameState, GridPoint, Identity, Placed } from './types';

export interface Placement {
  type: string;
  /** Set when moving something already on the lot. */
  movingId?: number;
  cell: GridPoint | null;
}

export type StoryStep = 'prologue' | 'fire' | 'scandal' | 'disguise';

export const PASTE_OVER_FEE = 15;
export const EDITOR_FEE = 20;
/** One-off signing fee for taking a roustabout back on. */
export const HIRE_FEE = 10;
/** Without these no money comes in, so they can always be replaced. */
const ESSENTIAL = ['booth_ticket', 'big_top'];
const AUTOSAVE_SECONDS = 5;

export interface Inspect {
  role: string;
  anim: 'idle' | 'walk' | 'work';
  facing: 1 | -1;
  guides: boolean;
}

export class GameStore {
  readonly state: GameState;
  readonly lighting: Lighting;
  placement: Placement | null = null;
  selectedId: number | null = null;
  selectedRole: string | null = null;
  /** When true, the next tap on the lot sets the selected crew's patrol zone. */
  settingPatrol = false;
  /** Set by the renderer: converts a screen point to a grid cell. */
  cellAt: (clientX: number, clientY: number) => GridPoint | null = () => null;

  /** Rig calibration view. A debug aid, so never saved. */
  inspect: Inspect | null = null;
  /** The prologue and rebrand screens. Nothing is lost until the new show opens. */
  story: StoryStep | null = null;
  /** The move to the next town. Nothing is saved until the train arrives. */
  transit: Journey | null = null;
  /** Counts arrivals, so the renderer knows to play the unloading. */
  unloads = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private sinceSave = 0;
  private version = 0;
  private sinceEmit = 0;
  private readonly listeners = new Set<() => void>();

  constructor() {
    const saved = load();
    this.state = saved.state;
    this.lighting = saved.lighting;
    if (saved.fresh) this.story = 'prologue';
  }

  /** Writes now. Also called when the page is hidden or closed. */
  save = () => {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    // The evacuation is only a scene; do not keep an emptied midway.
    if (this.story === null || this.story === 'prologue') store(this.state, this.lighting);
  };

  /** Debounced: a burst of actions becomes one write. */
  private queueSave() {
    if (this.saveTimer === null) this.saveTimer = setTimeout(this.save, 400);
  }

  setLighting(time: number, grid: boolean) {
    this.lighting.time = time;
    this.lighting.grid = grid;
    this.queueSave();
  }

  setInspect(inspect: Inspect | null) {
    this.inspect = inspect;
    this.placement = null;
    this.settingPatrol = false;
    this.emit();
  }

  /** Throws the saved show away and starts again. */
  reset() {
    this.change(() => {
      Object.assign(this.state, newGame({ nextId: this.state.nextId, news: 'A brand new show. Doors open!' }));
      this.placement = null;
      this.selectedId = null;
      this.selectedRole = null;
      this.settingPatrol = false;
      this.transit = null;
      this.railMap = false;
    });
    this.save();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getVersion = () => this.version;

  emit(): void {
    this.version++;
    for (const listener of this.listeners) listener();
  }

  /** Called every frame; the HUD is refreshed four times a second. */
  advance(realSeconds: number): void {
    // The show holds its breath during the story; only the evacuation moves.
    if (this.story === 'fire') for (const guest of this.state.guests) walk(guest, realSeconds, 2.6);
    else if (this.transit) this.travel(realSeconds * this.state.speed);
    else if (!this.story) simulationTick(this.state, realSeconds * this.state.speed);
    this.sinceSave += realSeconds;
    if (this.sinceSave >= AUTOSAVE_SECONDS) {
      this.sinceSave = 0;
      this.save();
    }
    this.sinceEmit += realSeconds;
    if (this.sinceEmit >= 0.25) {
      this.sinceEmit = 0;
      this.emit();
    }
  }

  private change(mutate: () => void): void {
    mutate();
    this.queueSave();
    this.emit();
  }

  setSpeed(speed: 0 | 1 | 2) {
    this.change(() => (this.state.speed = speed));
  }

  // ---------- building ----------
  /** A missing booth or big top can be bought with whatever is in the tin. */
  price(type: string): number {
    const { cost } = typeOf(type);
    const missing = ESSENTIAL.includes(type) && !this.state.structures.some((s) => s.type === type);
    return missing ? Math.min(cost, this.state.cash) : cost;
  }

  canAfford(type: string): boolean {
    return this.state.mode === 'sandbox' || this.state.cash >= this.price(type);
  }

  /** Top-left tile so the footprint is centred under the finger. */
  private origin(type: string, cell: GridPoint): GridPoint {
    const shift = Math.floor(typeOf(type).size / 2);
    return { col: cell.col - shift, row: cell.row - shift };
  }

  placementValid(): boolean {
    const p = this.placement;
    if (!p?.cell) return false;
    const { col, row } = this.origin(p.type, p.cell);
    const paid = p.movingId !== undefined || this.canAfford(p.type);
    const banned = p.type === 'menagerie' && p.movingId === undefined && this.state.noAnimals;
    return paid && !banned && fits(this.state.structures, p.type, col, row, p.movingId);
  }

  placementOrigin(): GridPoint | null {
    return this.placement?.cell ? this.origin(this.placement.type, this.placement.cell) : null;
  }

  startPlacing(type: string | null) {
    this.change(() => {
      this.placement = type ? { type, cell: null } : null;
      this.selectedId = null;
      this.settingPatrol = false;
    });
  }

  hover(clientX: number, clientY: number) {
    if (this.placement) this.placement.cell = this.cellAt(clientX, clientY);
  }

  /** Places at the hovered cell; keeps the tool selected if the spot is bad. */
  drop(): boolean {
    const p = this.placement;
    const origin = this.placementOrigin();
    if (!p || !origin || !this.placementValid()) {
      if (p?.movingId !== undefined) this.placement = null;
      else if (p) p.cell = null;
      this.state.news = p?.type === 'menagerie' && this.state.noAnimals ? 'This town bars animals.' : 'No room there.';
      this.emit();
      return false;
    }
    const s = this.state;
    const moving = s.structures.find((b) => b.id === p.movingId);
    if (moving) Object.assign(moving, origin);
    else {
      if (s.mode !== 'sandbox') s.cash -= this.price(p.type);
      s.structures.push({ id: s.nextId++, type: p.type, ...origin });
    }
    this.placement = null;
    this.reroute();
    s.news = moving ? `${typeOf(p.type).name} moved.` : `${typeOf(p.type).name} is up.`;
    this.queueSave();
    this.emit();
    return true;
  }

  /** Paths are stale once the lot changes. */
  private reroute() {
    const s = this.state;
    const gate = (p: GridPoint) => p.col === GATE.col && p.row === GATE.row;
    for (const crew of s.crew) crew.path = [];
    for (const guest of s.guests) {
      guest.state = 'leaving';
      guest.path = findPath(s.structures, { col: guest.x, row: guest.y }, gate) ?? [];
    }
  }

  structureAt(cell: GridPoint): Placed | undefined {
    return this.state.structures.find((s) => covers(s, cell.col, cell.row));
  }

  select(id: number | null) {
    this.change(() => (this.selectedId = id));
  }

  sell(id: number) {
    this.change(() => {
      const s = this.state;
      const found = s.structures.find((b) => b.id === id);
      if (!found) return;
      s.structures = s.structures.filter((b) => b !== found);
      if (s.mode !== 'sandbox') s.cash += typeOf(found.type).cost / 2;
      this.selectedId = null;
      this.reroute();
    });
  }

  // ---------- crew and acts ----------
  selectRole(role: string | null) {
    this.change(() => {
      this.selectedRole = role;
      this.settingPatrol = false;
    });
  }

  isHired(role: string): boolean {
    return this.state.crew.some((c) => c.role === role);
  }

  canHire(): boolean {
    return this.state.mode === 'sandbox' || this.state.cash >= HIRE_FEE;
  }

  hire(role: string) {
    if (this.isHired(role) || !this.canHire() || !roustabouts.some((r) => r.id === role)) return;
    this.change(() => {
      if (this.state.mode !== 'sandbox') this.state.cash -= HIRE_FEE;
      this.state.crew.push(crewMember(role));
      this.state.news = `A new ${roustabouts.find((r) => r.id === role)!.name.toLowerCase()} signs on.`;
    });
  }

  dismiss(role: string) {
    this.change(() => {
      this.state.crew = this.state.crew.filter((c) => c.role !== role);
      this.settingPatrol = false;
    });
  }

  askPatrol() {
    this.change(() => (this.settingPatrol = !this.settingPatrol));
  }

  setPatrol(cell: GridPoint) {
    this.change(() => {
      const crew = this.state.crew.find((c) => c.role === this.selectedRole);
      if (crew) {
        crew.zone = { ...cell, radius: crew.zone.radius };
        const target = this.structureAt(cell);
        crew.path = findPath(this.state.structures, { col: crew.x, row: crew.y },
          target ? beside(target) : (p) => p.col === cell.col && p.row === cell.row) ?? [];
      }
      this.settingPatrol = false;
    });
  }

  setAct(actId: string) {
    this.change(() => (this.state.show.actId = actId));
  }

  // ---------- headliner and spectacle ----------
  /** One star at a time; the signing fee is paid on booking. Empty releases them. */
  book(id: string) {
    const s = this.state;
    if (id === s.headliner) return;
    const star = performers.find((p) => p.id === id);
    this.change(() => {
      if (star && !this.spend(star.fee)) {
        s.news = `The ${star.name.toLowerCase()} wants the signing fee up front.`;
        return;
      }
      s.headliner = star?.id ?? '';
      s.star = null;
      s.news = star ? `The ${star.name.toLowerCase()} joins the bill.` : 'The headliner moves on.';
    });
  }

  setAfterShow(on: boolean) {
    this.change(() => (this.state.afterShow = on));
  }

  /** Counts parades, so the renderer knows to march one. */
  parades = 0;

  /** Once per town. */
  callParade(): boolean {
    const s = this.state;
    if (this.transit || this.story || !paradeReady(s) || !this.spend(paradeFee(s))) return false;
    this.change(() => {
      s.career.visit.paraded = true;
      s.buzz = Math.min(100, s.buzz + paradeBuzz(s));
      s.news = 'The Grand Street Parade rolls through town!';
      this.parades += 1;
    });
    cue('parade');
    return true;
  }

  // ---------- outfit ----------
  canAdvance(): boolean {
    const next = tiers[this.state.tier];
    return !!next && this.state.reputation >= next.unlockReputation && this.state.cash >= next.upgradeCost;
  }

  advanceTier() {
    if (!this.canAdvance()) return;
    this.change(() => {
      const next = tiers[this.state.tier]!;
      this.state.tier = next.tier;
      this.state.cash -= next.upgradeCost;
      this.state.news = `Now playing: ${next.name}!`;
    });
  }

  /** Sandbox only. */
  setTier(tier: number) {
    if (this.state.mode === 'sandbox') this.change(() => (this.state.tier = tier));
  }

  setMode(mode: string) {
    this.change(() => {
      const s = this.state;
      // Sandbox switches do not follow the show back into a real town.
      if (s.mode === 'sandbox' && mode !== 'sandbox') Object.assign(s, { noAnimals: false, rival: false, infamy: 0 });
      s.mode = mode;
      s.forceSunday = false;
      s.guests = [];
      s.ruckus = null;
      s.litter = [];
      s.show.phase = 'doors';
      s.show.timer = DOORS_SECONDS;
    });
  }

  /** Each country's train waits where it was left. */
  setCampaign(campaignId: string) {
    const campaign = campaigns.find((c) => c.id === campaignId);
    if (!campaign || campaignId === this.state.campaignId) return;
    this.change(() => {
      const s = this.state;
      s.career.positions[s.campaignId] = s.stopIndex;
      s.campaignId = campaignId;
      s.stopIndex = s.career.positions[campaignId] ?? 0;
      const stop = stopOf(s);
      rollWeather(s);
      s.noAnimals = false;
      s.rival = stop.ribbons.includes('beat_parade');
      s.town = stop.name;
      s.saturation = 0;
      s.townShows = 0;
      s.career.visit = newVisit(s.cash);
      s.guests = [];
      s.ruckus = null;
      s.litter = [];
      s.show.phase = 'doors';
      s.show.timer = DOORS_SECONDS;
      s.news = `The show crosses to ${stop.name}, ${campaign.title}.`;
    });
  }

  setEndless(on: boolean) {
    if (endlessOpen(this.state)) this.change(() => (this.state.career.endless = on));
  }

  /** The rail map is a screen, not a saved thing. */
  railMap = false;

  showMap(open: boolean) {
    this.railMap = open;
    this.placement = null;
    this.selectedId = null;
    this.settingPatrol = false;
    this.emit();
  }

  /** Frame-time readout; a debugging aid, so never saved. */
  showPerf = false;

  togglePerf() {
    this.showPerf = !this.showPerf;
    this.emit();
  }

  // ---------- town rules ----------
  private spend(fee: number): boolean {
    if (this.state.mode === 'sandbox') return true;
    if (this.state.cash < fee) return false;
    this.state.cash -= fee;
    return true;
  }

  pasteOver() {
    this.change(() => {
      const s = this.state;
      if (!s.rival || !this.spend(townFee(s, PASTE_OVER_FEE))) return;
      s.rival = false;
      s.news = 'Fresh bills go up over theirs.';
      if (s.mode === 'sandbox') return;
      // A bill war gets talked about, by the town and by the papers.
      s.buzz = Math.min(100, s.buzz + 8);
      s.infamy = Math.min(100, s.infamy + 8);
    });
  }

  treatEditor() {
    this.change(() => {
      const s = this.state;
      if (s.infamy <= 0 || !this.spend(townFee(s, EDITOR_FEE))) return;
      s.infamy = Math.max(0, s.infamy - 30);
      s.news = 'The editor finds kinder words, and fewer of them.';
      // Hushing the story hushes the talk too.
      if (s.mode !== 'sandbox') s.buzz = Math.max(0, s.buzz - 6);
    });
  }

  setDrink(drink: string) {
    if (modifierData.drinks.some((d) => d.id === drink)) this.change(() => (this.state.drink = drink));
  }

  /** Sandbox only: force a condition or a town rule. */
  setRule(rule: { weatherId?: string; noAnimals?: boolean; rival?: boolean; forceSunday?: boolean; infamy?: number }) {
    if (this.state.mode === 'sandbox') this.change(() => Object.assign(this.state, rule));
  }

  get sunday(): boolean {
    return isSunday(this.state);
  }

  // ---------- moving towns ----------
  strike(toIndex?: number) {
    if (this.story || this.transit || !canStrike(this.state)) return;
    this.change(() => {
      this.transit = planJourney(this.state, toIndex);
      this.railMap = false;
      this.placement = null;
      this.selectedId = null;
      this.settingPatrol = false;
      this.state.speed = 1;
    });
    cue('whistle');
  }

  private travel(seconds: number) {
    const journey = this.transit!;
    if (!rollJourney(journey, seconds)) return;
    if (journey.halted) this.emit();
    else this.unload(journey);
  }

  private unload(journey: Journey) {
    arrive(this.state, journey);
    this.unloads += 1;
    cue('whistle');
    this.save();
    this.emit();
  }

  chooseStopover(optionId: string) {
    if (this.transit && choose(this.state, this.transit, optionId)) this.emit();
  }

  /** Before arrival nothing has changed, so there is nothing to undo. */
  turnBack() {
    if (this.transit?.phase !== 'rolling') return;
    this.change(() => {
      this.transit = null;
      this.state.news = 'The wagons stay where they are.';
    });
  }

  openGates() {
    if (this.transit?.phase !== 'arrived') return;
    this.change(() => (this.transit = null));
    // A show of rank marches into town without being asked, if it can pay.
    this.callParade();
  }

  // ---------- story and rebrand ----------
  openStory(step: StoryStep = 'prologue') {
    this.change(() => {
      this.story = step;
      this.placement = null;
      this.selectedId = null;
      this.settingPatrol = false;
    });
  }

  storyStep(step: StoryStep) {
    this.change(() => {
      this.story = step;
      if (step !== 'fire') return;
      const s = this.state;
      s.ruckus = null;
      for (const guest of s.guests) {
        guest.state = 'leaving';
        guest.path = findPath(s.structures, { col: guest.x, row: guest.y }, (p) => p.col === GATE.col && p.row === GATE.row) ?? [];
      }
    });
  }

  /** Leaves the story with the show exactly as it was. */
  closeStory() {
    this.change(() => (this.story = null));
    this.save();
  }

  /** Burns the old outfit for good and opens a Tier 1 medicine show under a new face. */
  rebrand(showName: string, identity: Identity) {
    this.change(() => {
      const s = this.state;
      const rebrands = s.rebrands + 1;
      const fresh = newGame({
        speed: 1,
        mode: s.mode === 'sandbox' ? 'sandbox' : 'campaigns',
        campaignId: s.campaignId,
        stopIndex: s.stopIndex,
        weatherId: s.weatherId,
        rebrands,
        // Ribbons and trophies were earned; a new face does not burn them.
        career: { ...s.career, visit: newVisit(150 + 25 * rebrands) },
        history: s.history,
        showName: cleanName(showName).slice(0, 40) || 'Phoenix Medicine Show',
        identity: { ...identity, stageName: cleanName(identity.stageName) || 'The Stranger' },
        infamy: 25,
        cash: 150 + 25 * rebrands,
        nextId: s.nextId,
        news: 'From the ashes, a new name on the wagons.',
      });
      fresh.structures.push({ id: fresh.nextId++, type: 'medicine_stage', col: 1, row: 8 });
      Object.assign(s, fresh);
      this.story = null;
      this.selectedRole = null;
    });
    this.save();
  }
}

export const game = new GameStore();
