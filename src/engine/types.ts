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

/** The Ringmaster's public face. Changed by rebranding. */
export interface Identity {
  stageName: string;
  hat: string;
  coat: string;
  mask: boolean;
  livery: string;
}

export interface Headline {
  text: string;
  town: string;
  day: number;
  /** Positive is praise, negative is scandal. */
  score: number;
}

/** What has happened since the show unloaded here; ribbons are judged on it. */
export interface Visit {
  cash: number;
  thunder: number;
  favourite: number;
  /** Best house so far, as a share of capacity. */
  house: number;
  fines: number;
  brawls: number;
  late: number;
  headline: Headline | null;
  /** The street parade has marched here. */
  paraded: boolean;
  /** After-Show takings since unloading. */
  after: number;
}

/** Everything that outlasts a town, a campaign switch or a rebrand. */
export interface Career {
  /** "campaign:stop" for each town played. */
  played: string[];
  /** "campaign:stop:ribbon" for each Blue Ribbon won. */
  ribbons: string[];
  toursDone: string[];
  endless: boolean;
  /** Where each other campaign's train was left. */
  positions: Record<string, number | undefined>;
  visit: Visit;
  best: Headline | null;
  worst: Headline | null;
  /** Seconds lived at Winter Quarters; turns the seasons. */
  seasonClock: number;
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
  /** Booked headline performer's id, or empty. */
  headliner: string;
  /** The headliner walking the lot; rebuilt, never saved. */
  star: Crew | null;
  /** Sell After-Show tickets when the act ends. */
  afterShow: boolean;
  ruckus: (GridPoint & { timer: number; progress: number }) | null;
  identity: Identity;
  /** Shows played; day 0 is a Monday. */
  day: number;
  /** Rules of the town the show is in. */
  noAnimals: boolean;
  rival: boolean;
  /** Bad press, 0-100. */
  infamy: number;
  /** How worn out this town is, 0-100, and how many shows it has had. */
  saturation: number;
  townShows: number;
  /** Where the show stands now; empty on the home lot. */
  town: string;
  /** Towns played, newest first. */
  history: { day: number; town: string; weather: string; shows: number; date?: string; ribbons?: string[]; headline?: string }[];
  career: Career;
  /** What the show wagon pours: a drink id from modifiers.json. */
  drink: string;
  /** Sandbox switch that makes every day a Sunday. */
  forceSunday: boolean;
  spawnTimer: number;
  serveTimer: number;
  news: string;
  nextId: number;
}
