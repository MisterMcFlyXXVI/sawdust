export interface Palette {
  primary: string;
  secondary: string;
  accent: string;
  paper: string;
  glow: string;
}

export interface Ordinance {
  id: string;
  name: string;
  summary: string;
  ticketTaxPct: number;
  crowdPct: number;
}

export interface Weather {
  id: string;
  name: string;
  weight: number;
  crowdPct: number;
  wearPct: number;
  /** Key into modifiers.json. */
  condition: string;
}

export interface Stop {
  order: number;
  id: string;
  name: string;
  /** 1-based index into the campaign's acts. */
  act: number;
  date: string;
  line: string;
  ground: 'dirt' | 'mud' | 'snow' | 'cobble';
  /** Weather ids of the campaign and how often each comes here. */
  weather: Record<string, number | undefined>;
  ordinance: Ordinance;
  /** Act tags this town likes; "patter" is the pitchman's art. */
  likes: string[];
  /** Three Blue Ribbon ids from ribbons.json. */
  ribbons: string[];
  /** Branches onward; absent means the next in order, empty means the finale. */
  next?: string[];
  palette: Palette;
}

export interface Ribbon {
  id: string;
  name: string;
  goal: string;
}

export interface Trophy {
  id: string;
  name: string;
  perk: string;
  /** Exactly one of these is what earns it. */
  ribbons?: number;
  stops?: number;
  tour?: string;
}

export interface Campaign {
  id: string;
  title: string;
  years: number[];
  palette: Palette;
  /** Chances are rolled each time the show reaches a new town. */
  rules: { blueLaws: boolean; noAnimalsChance: number; rivalChance: number };
  ordinances: Ordinance[];
  weather: Weather[];
  assetKeys: Record<string, string>;
  acts: string[];
  stops: Stop[];
}

export interface Tier {
  tier: number;
  id: string;
  name: string;
  /** "kerosene" (tiers 1-4) or "carbon_arc" (tiers 5-8). */
  lighting: string;
  unlockReputation: number;
  upgradeCost: number;
  ticketPrice: number;
  guestCap: number;
  prologueEvent?: string;
}

export interface Performer {
  /** Also the rig folder under public/assets/rigs/. */
  id: string;
  name: string;
  /** Booking below this tier drains reputation. */
  tier: number;
  fee: number;
  wagePerMinute: number;
  tags: string[];
  /** Percentage of the usual crowd. */
  crowdPct: number;
  /** Added to readiness. */
  readiness: number;
  /** Extra reputation from a thunderous house. */
  prestige: number;
  perk: string;
}

export interface Act {
  id: string;
  name: string;
  tier: number;
  /** "animal" | "aerial" | "oddity" | "loud" */
  tags: string[];
}

export interface Condition {
  move: number;
  repair: number;
  oil: number;
  drink: string | null;
  /** "rain" | "snow" | "sand" falling over the lot. */
  sky: string | null;
}

export interface Modifiers {
  conditions: Record<string, Condition | undefined>;
  drinks: { id: string; name: string }[];
}

export interface IdentityOptions {
  showNames: string[];
  stageNames: string[];
  liveries: { id: string; name: string; palette: Palette | null }[];
}

export interface Wardrobe {
  coats: { id: string; name: string; colour: string }[];
  hats: { id: string; name: string }[];
}

export interface StructureType {
  id: string;
  name: string;
  /** Footprint in grid tiles (square). */
  size: number;
  /** Drawn width in diorama units. */
  width: number;
  cost: number;
  tier: number;
  /** "show" | "ticket" | "concession" | "attraction" | "light" */
  kind: string;
  /** Stand-in art while no PNG is uploaded. */
  fallback: string;
}

export interface Roustabout {
  id: string;
  name: string;
  duty: string;
  rig: string;
  wagePerMinute: number;
}

export interface GameMode {
  id: string;
  name: string;
  summary: string;
}

export interface ImageSpec {
  /** Paths under public/assets/ without extension, in priority order. */
  sources: string[];
  max?: number;
  tile?: number;
  mirror?: boolean;
}

export interface AssetManifest {
  images: Record<string, ImageSpec>;
  rigs: string[];
}

/** Shape of public/assets/generated/index.json (written by scripts/process-art.mjs). */
export interface GeneratedIndex {
  images: Record<string, { file: string; data?: string } | undefined>;
  rigs: Record<string, string | undefined>;
  /** True when the rebrand costumes were built. */
  wardrobe?: boolean;
}

export interface RouteOption {
  id: string;
  label: string;
  /** Cash, at the Tier 3 rate; scaled like other fees. */
  cost?: number;
  buzz?: number;
  infamy?: number;
  reputation?: number;
  rigging?: number;
  canvas?: number;
  /** Extra days lost on the line. */
  days?: number;
  /** Sets or clears a rival in the next town. */
  rival?: boolean;
  outcome?: string;
}

export interface Route {
  /** Journey length at normal speed. */
  seconds: number;
  /** Where along the line (0-1) the train stops for a choice. */
  stopovers: number[];
  events: { id: string; title: string; text: string; options: RouteOption[] }[];
}

export interface TrainData {
  /** Height of the coupler in generated pixels and in scene units: the shared scale. */
  couplerPx: number;
  couplerUnits: number;
  /** Positions below are [along from the car's left end, up from the rail], in coupler heights. */
  flatDeck: number;
  loco: { stack: number[]; headlamp: number[]; cab: number[] };
  coachWindows: { first: number; pitch: number; count: number; y: number; width: number; height: number };
  bob: Record<string, number | undefined>;
  showCars: { asset: string; name: string; tier: number; animal: boolean; with?: string }[];
  freightByTier: number[];
  coachesByTier: number[];
  loads: { type: string; name: string }[];
}
