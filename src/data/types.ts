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
  stops: { order: number; id: string; name: string; palette: Palette }[];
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
  towns: Record<string, string[] | undefined>;
  events: { id: string; title: string; text: string; options: RouteOption[] }[];
}

/** How to turn art drawn at an angle into a side view: trim it, then level it. */
export interface AngledArt {
  size: number[];
  shear: number;
  origin: number[];
  width: number;
  keep: number[][];
}

export interface TrainData {
  angled: Record<string, AngledArt | undefined>;
  freightByTier: number[];
  coachesByTier: number[];
  loads: { type: string; name: string }[];
}
