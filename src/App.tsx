import { useState } from 'react';
import { DioramaCanvas } from './renderer/DioramaCanvas';
import { Hud } from './ui/Hud';

export function App() {
  const [time, setTime] = useState(0.5);
  const [grid, setGrid] = useState(false);
  const [fire, setFire] = useState(false);

  return (
    <main>
      <DioramaCanvas time={time} grid={grid} fire={fire} />
      <Hud time={time} grid={grid} fire={fire} onTime={setTime} onGrid={setGrid} onFire={setFire} />
    </main>
  );
}
