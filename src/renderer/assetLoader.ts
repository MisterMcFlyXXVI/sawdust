/** Loads the game-ready art that scripts/process-art.mjs wrote to assets/generated/. */
import { Assets, Rectangle, Texture } from 'pixi.js';
import type { GeneratedIndex } from '../data/types';
import { SkeletalRig } from '../rigs/SkeletalRig';

const BASE = `${import.meta.env.BASE_URL}assets/generated`;

export interface LoadedSprite {
  /** One frame for a still image, more for a looping spritesheet. */
  frames: Texture[];
  fps: number;
  /** Set by the Blender baker. */
  anchor?: number[];
}

/** Sidecar .json of a spritesheet. */
interface SheetData {
  frameWidth: number;
  frameHeight: number;
  frames: number;
  columns: number;
  fps: number;
  anchor?: number[];
}

export async function loadIndex(): Promise<GeneratedIndex> {
  try {
    return (await (await fetch(`${BASE}/index.json`, { cache: 'no-cache' })).json()) as GeneratedIndex;
  } catch {
    return { images: {}, rigs: {} };
  }
}

export async function loadImage(index: GeneratedIndex, key: string): Promise<LoadedSprite | null> {
  const entry = index.images[key];
  if (!entry) return null;
  try {
    const sheet = await Assets.load<Texture>(`${BASE}/${entry.file}`);
    if (!entry.data) return { frames: [sheet], fps: 0 };
    const data = (await (await fetch(`${BASE}/${entry.data}`)).json()) as SheetData;
    const { frameWidth: width, frameHeight: height, columns } = data;
    const frames = Array.from({ length: data.frames }, (_, i) => new Texture({
      source: sheet.source,
      frame: new Rectangle((i % columns) * width, Math.floor(i / columns) * height, width, height),
    }));
    return { frames, fps: data.fps, anchor: data.anchor };
  } catch (error) {
    console.warn(`Could not load ${key}`, error);
    return null;
  }
}

export async function loadRig(role: string): Promise<SkeletalRig | null> {
  try {
    return await SkeletalRig.load(`${BASE}/rigs/${role}`);
  } catch (error) {
    console.warn(`Could not load rig ${role}`, error);
    return null;
  }
}
