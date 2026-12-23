/** Grid types for future crowd and roustabout pathfinding. Not implemented in Pass 1. */
export interface GridPoint {
  col: number;
  row: number;
}

export type FindPath = (from: GridPoint, to: GridPoint) => GridPoint[];
