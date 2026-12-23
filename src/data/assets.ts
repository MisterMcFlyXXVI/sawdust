/**
 * Typed view of assets.json: every planned sprite, rig, texture and banner path.
 * Uploads are only read. Generated art goes to public/assets/generated/, and
 * the sprite bakers write only to public/assets/sprites/baked/.
 */
import json from './assets.json';
import type { AssetManifest } from './types';

export const assetManifest: AssetManifest = json;
