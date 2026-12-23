/** Typed entry point for all game data. Edit the JSON files, not this one. */
import assetsJson from './assets.json';
import america from './campaigns/america.json';
import france from './campaigns/france.json';
import germany from './campaigns/germany.json';
import italy from './campaigns/italy.json';
import russia from './campaigns/russia.json';
import worldTour from './campaigns/world_tour.json';
import modesJson from './modes.json';
import roustaboutsJson from './roustabouts.json';
import tiersJson from './tiers.json';
import type { AssetManifest, Campaign, GameMode, Roustabout, Tier } from './types';

export const campaigns: Campaign[] = [america, france, germany, russia, italy, worldTour];
export const tiers: Tier[] = tiersJson;
export const roustabouts: Roustabout[] = roustaboutsJson;
export const modes: GameMode[] = modesJson;
export const assetManifest: AssetManifest = assetsJson;
