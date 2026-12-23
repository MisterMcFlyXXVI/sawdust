/** Continuous simulation step. Pass 1 only advances the clock. */
export interface SimState {
  elapsed: number;
}

export function simulationTick(state: SimState, dt: number): SimState {
  return { ...state, elapsed: state.elapsed + dt };
}
