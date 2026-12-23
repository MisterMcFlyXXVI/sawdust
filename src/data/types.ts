export interface Campaign {
  status: string;
  id: string;
  title: string;
  years: number[];
  palette: string[];
  stops: { order: number; id: string; name: string }[];
}

export interface Tier {
  tier: number;
  id: string;
  name: string;
  /** "kerosene" (tiers 1-4) or "carbon_arc" (tiers 5-8). */
  lighting: string;
  prologueEvent?: string;
}

export interface Roustabout {
  id: string;
  name: string;
  duty: string;
  rig: string;
}

export interface GameMode {
  id: string;
  name: string;
  summary: string;
}

export interface SpriteSlot {
  id: string;
  /** Relative to public/assets/. */
  path: string;
  /** Position in diorama units; (0, 0) is the middle of the lot. */
  x: number;
  y: number;
  /** On-screen height in diorama units; width follows the image. */
  height: number;
  anchor: number[];
  /** Width of the contact shadow. */
  shadow: number;
  /** Sine-wave sway strength (0 = still). */
  sway: number;
  /** Built-in stand-in art while the PNG is missing. */
  fallback?: string;
}

export interface RigSlot {
  id: string;
  x: number;
  y: number;
  height: number;
  animation: string;
}

export interface AssetManifest {
  textures: { ground: string; paperGrain: string };
  slots: SpriteSlot[];
  rigs: RigSlot[];
}
