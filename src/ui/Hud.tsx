import { useEffect, useState } from 'react';
import { campaigns, identityOptions } from '../data';
import { typeOf } from '../engine/grid';
import { playedOut } from '../engine/modifiers';
import { BuildDrawer } from './drawers/BuildDrawer';
import { CrewDrawer } from './drawers/CrewDrawer';
import { LedgerDrawer } from './drawers/LedgerDrawer';
import { ShowDrawer } from './drawers/ShowDrawer';
import { PerfReadout } from './PerfReadout';
import { RigCheck } from './RigCheck';
import { Story } from './Story';
import { TownStrip } from './TownStrip';
import { TransitHud } from './TransitHud';
import { money, useGame } from './useGame';

interface HudProps {
  time: number;
  grid: boolean;
  fire: boolean;
  onTime: (time: number) => void;
  onGrid: (grid: boolean) => void;
  onFire: (fire: boolean) => void;
}

const TABS = ['Build', 'Ledger', 'Crew', 'Show'] as const;
type Tab = (typeof TABS)[number];
const SPEEDS = [[0, 'Pause'], [1, 'Play'], [2, '2x']] as const;

export function Hud({ time, grid, fire, onTime, onGrid, onFire }: HudProps) {
  const game = useGame();
  const { state } = game;
  const [tab, setTab] = useState<Tab | null>(null);
  const [dragging, setDragging] = useState(false);

  // Regional palette swap.
  const campaign = campaigns.find((c) => c.id === state.campaignId) ?? campaigns[0]!;
  // A rebranded show may print in its own colours wherever it goes.
  const livery = identityOptions.liveries.find((l) => l.id === state.identity.livery)?.palette;
  const palette = livery ?? campaign.stops[state.stopIndex]?.palette ?? campaign.palette;
  useEffect(() => {
    const style = document.documentElement.style;
    style.setProperty('--vermilion', palette.primary);
    style.setProperty('--teal', palette.secondary);
    style.setProperty('--gold', palette.accent);
    style.setProperty('--cream', palette.paper);
  }, [palette]);

  const closeTab = () => setTab(null);

  if (game.inspect) return <RigCheck />;
  if (game.story) return <Story />;
  if (game.transit) return <TransitHud />;

  return (
    <>
      <header className="placard title">
        <h1>SAWDUST</h1>
        <p>{state.rebrands ? state.showName : 'The Most Magnificent Show'}</p>
      </header>

      <section className="placard controls" aria-label="Lighting controls">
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
          <button type="button" className="danger" aria-pressed={fire} onClick={() => onFire(!fire)}>
            Canvas Fire
          </button>
        </div>
      </section>

      <TownStrip onOpen={() => setTab('Ledger')} />

      {state.ruckus && <div className="placard rube" role="alert">Hey, Rube!</div>}

      <div className="dock">
        {game.showPerf && <PerfReadout />}
        {(game.placement || game.settingPatrol) && !dragging && (
          <div className="placard chip">
            <span>{game.placement ? `Placing ${typeOf(game.placement.type).name}: tap the lot.` : 'Tap the lot to set the patrol.'}</span>
            <button type="button" onClick={() => (game.placement ? game.startPlacing(null) : game.askPatrol())}>
              Cancel
            </button>
          </div>
        )}
        {!tab && !game.placement && !game.settingPatrol && playedOut(state) && (
          <div className="placard chip">
            <span>This town is played out.</span>
            <button type="button" onClick={() => game.strike()}>
              Strike the Tents
            </button>
          </div>
        )}
        {tab && (
          <section className={`placard drawer${dragging ? ' faded' : ''}`} aria-label={tab}>
            {tab === 'Build' && <BuildDrawer onPicked={closeTab} onDragging={setDragging} />}
            {tab === 'Ledger' && <LedgerDrawer />}
            {tab === 'Crew' && <CrewDrawer onPatrol={closeTab} />}
            {tab === 'Show' && <ShowDrawer />}
          </section>
        )}
        <nav className="placard bar">
          <div className="status">
            <b>{state.mode === 'sandbox' ? 'Sandbox' : money(state.cash)}</b>
            <span aria-live="polite">{state.news}</span>
          </div>
          <div className="speeds">
            {SPEEDS.map(([speed, label]) => (
              <button key={speed} type="button" aria-pressed={state.speed === speed} onClick={() => game.setSpeed(speed)}>
                {label}
              </button>
            ))}
          </div>
          <div className="tabs">
            {TABS.map((name) => (
              <button key={name} type="button" aria-expanded={tab === name} aria-pressed={tab === name} onClick={() => setTab(tab === name ? null : name)}>
                {name}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </>
  );
}
