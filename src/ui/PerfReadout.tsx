import { useEffect, useState } from 'react';
import { perf } from '../renderer/quality';
import { useGame } from './useGame';

/** Frames per second and the slowest frame, over the last second. */
export function PerfReadout() {
  const { state } = useGame();
  const [text, setText] = useState('Counting frames…');

  useEffect(() => {
    const clear = () => Object.assign(perf, { frames: 0, total: 0, worst: 0 });
    clear();
    const timer = window.setInterval(() => {
      if (!perf.frames) return;
      const average = perf.total / perf.frames;
      setText(`${Math.round(1000 / average)} fps, ${average.toFixed(1)} ms average, ${Math.round(perf.worst)} ms worst. Effects ${perf.level} of 2, scale ${perf.resolution.toFixed(2)}`);
      clear();
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="placard perf">
      {text}, {state.guests.length} guests
    </div>
  );
}
