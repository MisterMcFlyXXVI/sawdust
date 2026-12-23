/** Breadth-first search over the lot; plenty fast for a 12 x 12 grid. */
import { covers, isFree, LOT, typeOf } from './grid';
import type { GridPoint, Placed } from './types';

const STEPS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

/** Path from `from` to the nearest free cell matching `goal`, or null. */
export function findPath(structures: Placed[], from: GridPoint, goal: (p: GridPoint) => boolean): GridPoint[] | null {
  const start = { col: Math.floor(from.col), row: Math.floor(from.row) };
  const key = (p: GridPoint) => p.row * LOT + p.col;
  const cameFrom = new Map<number, GridPoint | null>([[key(start), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head]!;
    if (goal(current) && isFree(structures, current.col, current.row)) {
      const path: GridPoint[] = [];
      for (let p: GridPoint | null = current; p; p = cameFrom.get(key(p)) ?? null) path.unshift(p);
      return path.slice(1);
    }
    for (const [dc, dr] of STEPS) {
      const next = { col: current.col + dc, row: current.row + dr };
      // Anyone caught inside a new footprint may walk out of it.
      const stuck = !isFree(structures, current.col, current.row);
      if (next.col < 0 || next.row < 0 || next.col >= LOT || next.row >= LOT) continue;
      if (cameFrom.has(key(next)) || (!stuck && !isFree(structures, next.col, next.row))) continue;
      cameFrom.set(key(next), current);
      queue.push(next);
    }
  }
  return null;
}

/** Goal test: any cell touching the structure. */
export function beside(target: Placed): (p: GridPoint) => boolean {
  const { size } = typeOf(target.type);
  return (p) =>
    !covers(target, p.col, p.row) &&
    p.col >= target.col - 1 && p.col <= target.col + size &&
    p.row >= target.row - 1 && p.row <= target.row + size;
}

export function near(point: GridPoint, radius = 0): (p: GridPoint) => boolean {
  return (p) => Math.abs(p.col - point.col) <= radius && Math.abs(p.row - point.row) <= radius;
}
