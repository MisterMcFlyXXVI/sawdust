/** Typed entry point for all game data. Edit the JSON files, not this one. */
import actsJson from './acts.json';
import america from './campaigns/america.json';
import france from './campaigns/france.json';
import germany from './campaigns/germany.json';
import italy from './campaigns/italy.json';
import russia from './campaigns/russia.json';
import worldTour from './campaigns/world_tour.json';
import wardrobeJson from '../rigs/disguises.json';
import identityJson from './identity.json';
import modifiersJson from './modifiers.json';
import modesJson from './modes.json';
import roustaboutsJson from './roustabouts.json';
import structuresJson from './structures.json';
import tiersJson from './tiers.json';
import type { Act, Campaign, GameMode, IdentityOptions, Modifiers, Roustabout, StructureType, Tier, Wardrobe } from './types';

export { assetManifest } from './assets';
export const campaigns: Campaign[] = [america, france, germany, russia, italy, worldTour];
export const tiers: Tier[] = tiersJson;
export const acts: Act[] = actsJson;
export const structureTypes: StructureType[] = structuresJson;
export const roustabouts: Roustabout[] = roustaboutsJson;
export const modes: GameMode[] = modesJson;
export const modifierData: Modifiers = modifiersJson;
export const identityOptions: IdentityOptions = identityJson;
export const wardrobe: Wardrobe = wardrobeJson;
