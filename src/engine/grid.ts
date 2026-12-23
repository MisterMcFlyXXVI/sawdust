import { structureTypes } from '../data';
import type { GridPoint, Placed } from './types';

export const LOT = 12;
export const TILE_WIDTH = 72;
export const TILE_HEIGHT = 36;
/** Where the crowd walks in: the front corner of the lot. */
export const GATE: GridPoint = { col: 11, row: 11 };

/** Isometric projection of a continuous grid position into diorama units. */
export function toWorld(col: number, row: number): { x: number; y: number } {
  return { x: ((col - row) * TILE_WIDTH) / 2, y: ((col + row) * TILE_HEIGHT) / 2 };
}

export function toGrid(x: number, y: number): { col: number; row: number } {
  const a = x / (TILE_WIDTH / 2);
  const b = y / (TILE_HEIGHT / 2);
  return { col: (a + b) / 2, row: (b - a) / 2 };
}

export function typeOf(id: string) {
  const type = structureTypes.find((t) => t.id === id);
  if (!type) throw new Error(`Unknown structure "${id}" (see src/data/structures.json)`);
  return type;
}

export function covers(placed: Placed, col: number, row: number): boolean {
  const { size } = typeOf(placed.type);
  return col >= placed.col && col < placed.col + size && row >= placed.row && row < placed.row + size;
}

export function inLot(col: number, row: number): boolean {
  return col >= 0 && row >= 0 && col < LOT && row < LOT;
}

export function isFree(structures: Placed[], col: number, row: number): boolean {
  return inLot(col, row) && !structures.some((s) => covers(s, col, row));
}

/** Does a footprint fit here without overlapping anything or blocking the gate? */
export function fits(structures: Placed[], type: string, col: number, row: number, ignoreId?: number): boolean {
  const { size } = typeOf(type);
  if (col < 0 || row < 0 || col + size > LOT || row + size > LOT) return false;
  const others = structures.filter((s) => s.id !== ignoreId);
  for (let c = col; c < col + size; c++) {
    for (let r = row; r < row + size; r++) {
      if ((c === GATE.col && r === GATE.row) || !isFree(others, c, r)) return false;
    }
  }
  return true;
}

/** Grid distance between the centres of two footprints. */
export function distance(a: Placed, b: Placed): number {
  const centre = (p: Placed) => {
    const half = typeOf(p.type).size / 2;
    return [p.col + half, p.row + half] as const;
  };
  const [ac, ar] = centre(a);
  const [bc, br] = centre(b);
  return Math.hypot(ac - bc, ar - br);
}
