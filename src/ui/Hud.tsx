interface HudProps {
  time: number;
  grid: boolean;
  fire: boolean;
  onTime: (time: number) => void;
  onGrid: (grid: boolean) => void;
  onFire: (fire: boolean) => void;
}

export function Hud({ time, grid, fire, onTime, onGrid, onFire }: HudProps) {
  return (
    <>
      <header className="placard title">
        <h1>SAWDUST</h1>
        <p>The Most Magnificent Show</p>
      </header>

      <section className="placard controls" aria-label="Preview controls">
        <label className="lamp-slider">
          <span className="visually-hidden">Time of day</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(time * 100)}
            aria-valuetext={time < 0.25 ? 'Day' : time < 0.75 ? 'Dusk' : 'Night'}
            onChange={(event) => onTime(Number(event.target.value) / 100)}
          />
          <span className="ticks" aria-hidden="true">
            <span>Day</span>
            <span>Dusk</span>
            <span>Night</span>
          </span>
        </label>
        <div className="buttons">
          <button type="button" aria-pressed={grid} onClick={() => onGrid(!grid)}>
            Grid Lines
          </button>
          <button type="button" className="fire" aria-pressed={fire} onClick={() => onFire(!fire)}>
            Canvas Fire
          </button>
        </div>
      </section>
    </>
  );
}
