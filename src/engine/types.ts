export interface GridPoint {
  col: number;
  row: number;
}

export interface Placed extends GridPoint {
  id: number;
  type: string;
}

export interface Walker {
  /** Continuous grid position. */
  x: number;
  y: number;
  path: GridPoint[];
  facingLeft: boolean;
}

export interface Guest extends Walker {
  id: number;
  look: number;
  state: 'arriving' | 'queueing' | 'at_stall' | 'watching' | 'leaving';
  timer: number;
}

export interface Crew extends Walker {
  role: string;
  state: 'patrol' | 'task' | 'alert';
  anim: 'idle' | 'walk' | 'work';
  timer: number;
  zone: GridPoint & { radius: number };
  litterId: number | null;
}

export interface Show {
  actId: string;
  phase: 'doors' | 'late' | 'performing';
  timer: number;
  lastApplause: 'thunderous' | 'lukewarm' | null;
}

export interface GameState {
  elapsed: number;
  speed: 0 | 1 | 2;
  mode: string;
  campaignId: string;
  stopIndex: number;
  showName: string;
  rebrands: number;
  tier: number;
  cash: number;
  reputation: number;
  buzz: number;
  /** Readiness meters, 0-100. */
  rigging: number;
  canvas: number;
  weatherId: string;
  structures: Placed[];
  guests: Guest[];
  crew: Crew[];
  litter: (GridPoint & { id: number })[];
  show: Show;
  ruckus: (GridPoint & { timer: number; progress: number }) | null;
  /** Seconds left in the burning-canvas prologue; 0 when not running. */
  prologue: number;
  spawnTimer: number;
  serveTimer: number;
  news: string;
  nextId: number;
}
