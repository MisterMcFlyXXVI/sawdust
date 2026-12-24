import { useEffect, useState } from 'react';
import { game } from './engine/store';
import { DioramaCanvas } from './renderer/DioramaCanvas';
import { Hud } from './ui/Hud';

export function App() {
  const [time, setTime] = useState(game.lighting.time);
  const [grid, setGrid] = useState(game.lighting.grid);
  const [fire, setFire] = useState(false);

  useEffect(() => game.setLighting(time, grid), [time, grid]);

  // iOS may close a page without warning; save whenever it is put away.
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && game.save();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', game.save);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', game.save);
    };
  }, []);

  return (
    <main>
      <DioramaCanvas time={time} grid={grid} fire={fire} />
      <Hud time={time} grid={grid} fire={fire} onTime={setTime} onGrid={setGrid} onFire={setFire} />
    </main>
  );
}
