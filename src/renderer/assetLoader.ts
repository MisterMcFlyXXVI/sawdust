/** Loads whatever has been uploaded to public/assets/, using the generated index. */
import { Assets, Rectangle, Texture } from 'pixi.js';
import { SkeletalRig } from '../rigs/SkeletalRig';
import type { RigDefinition } from '../rigs/types';

const BASE = `${import.meta.env.BASE_URL}assets`;

export interface LoadedSprite {
  /** One frame for a still image, more for a looping spritesheet. */
  frames: Texture[];
  fps: number;
  /** Set by the Blender baker; overrides the manifest anchor. */
  anchor?: number[];
}

/** Sidecar .json: the Blender baker's grid format, or the rig baker's animation rows. */
interface SheetData {
  frameWidth?: number;
  frameHeight?: number;
  frames?: number;
  columns?: number;
  fps?: number;
  anchor?: number[];
  frameSize?: number;
  animations?: Record<string, { row: number; frames: number; fps: number } | undefined>;
}

export async function loadIndex(): Promise<Set<string>> {
  try {
    const response = await fetch(`${BASE}/asset-index.json`, { cache: 'no-cache' });
    const data = (await response.json()) as { files: string[] };
    return new Set(data.files);
  } catch {
    return new Set();
  }
}

export async function loadSprite(index: Set<string>, path: string): Promise<LoadedSprite | null> {
  if (!index.has(path)) return null;
  try {
    const sheet = await Assets.load<Texture>(`${BASE}/${path}`);
    const sidecar = path.replace(/\.[^.]+$/, '.json');
    if (!index.has(sidecar)) return { frames: [sheet], fps: 0 };

    const data = (await (await fetch(`${BASE}/${sidecar}`)).json()) as SheetData;
    const idle = data.animations?.idle;
    const width = data.frameWidth ?? data.frameSize ?? sheet.width;
    const height = data.frameHeight ?? data.frameSize ?? sheet.height;
    const count = idle?.frames ?? data.frames ?? 1;
    const columns = data.columns ?? (idle ? count : Math.floor(sheet.width / width));
    const firstRow = idle?.row ?? 0;
    const frames = Array.from({ length: count }, (_, i) => new Texture({
      source: sheet.source,
      frame: new Rectangle((i % columns) * width, (firstRow + Math.floor(i / columns)) * height, width, height),
    }));
    return { frames, fps: idle?.fps ?? data.fps ?? 12, anchor: data.anchor };
  } catch (error) {
    console.warn(`Could not load ${path}`, error);
    return null;
  }
}

export async function loadRig(index: Set<string>, id: string): Promise<SkeletalRig | null> {
  if (!index.has(`rigs/${id}/rig.json`)) return null;
  try {
    const definition = (await (await fetch(`${BASE}/rigs/${id}/rig.json`)).json()) as RigDefinition;
    if (!definition.parts.every((part) => index.has(`rigs/${id}/${part.file}`))) return null;
    return await SkeletalRig.load(`${BASE}/rigs/${id}`);
  } catch (error) {
    console.warn(`Could not load rig ${id}`, error);
    return null;
  }
}
