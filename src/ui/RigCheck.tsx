import { performers, roustabouts } from '../data';
import { useGame } from './useGame';

/** Controls for the calibration view; the figure itself is drawn on the lot. */
export function RigCheck() {
  const game = useGame();
  const inspect = game.inspect;
  if (!inspect) return null;
  const set = (change: Partial<typeof inspect>) => game.setInspect({ ...inspect, ...change });

  return (
    <div className="placard rigcheck">
      <div className="chips">
        {[...roustabouts, ...performers].map((r) => (
          <button key={r.id} type="button" aria-pressed={inspect.role === r.id} onClick={() => set({ role: r.id })}>
            {r.name}
          </button>
        ))}
      </div>
      <div className="chips">
        {(['idle', 'walk', 'work'] as const).map((anim) => (
          <button key={anim} type="button" aria-pressed={inspect.anim === anim} onClick={() => set({ anim })}>
            {anim[0]!.toUpperCase() + anim.slice(1)}
          </button>
        ))}
        <button type="button" onClick={() => set({ facing: inspect.facing === 1 ? -1 : 1 })}>
          Flip
        </button>
        <button type="button" aria-pressed={inspect.guides} onClick={() => set({ guides: !inspect.guides })}>
          Joints
        </button>
        <button type="button" onClick={() => game.setInspect(null)}>
          Close
        </button>
      </div>
    </div>
  );
}
