import { consist } from '../engine/consist';
import { cue } from '../engine/cues';
import { notices, weatherOf } from '../engine/modifiers';
import { canChoose, eventOf, optionCost } from '../engine/transit';
import { ribbonName, stopOf, trophiesWon } from '../engine/tour';
import type { RouteOption } from '../data/types';
import { PerfReadout } from './PerfReadout';
import { money, useGame } from './useGame';

const SPEEDS = [[0, 'Pause'], [1, 'Play'], [2, '2x']] as const;

/** The trade spelled out under each choice. */
function effects(cost: number, option: RouteOption): string {
  const signed = (v: number | undefined, label: string) => (v ? `${label} ${v > 0 ? '+' : ''}${v}` : '');
  const parts = [
    cost ? money(cost) : '',
    signed(option.buzz, 'buzz'),
    signed(option.infamy, 'press heat'),
    signed(option.reputation, 'reputation'),
    signed(option.rigging, 'rigging'),
    signed(option.canvas, 'canvas'),
    option.days ? `${option.days} day lost` : '',
    option.rival === true ? 'rival in town' : '',
    option.rival === false ? 'no rival' : '',
  ];
  return parts.filter(Boolean).join(', ') || 'no cost';
}

/** Everything on screen while the show is between towns, and as it unloads. */
export function TransitHud() {
  const game = useGame();
  const { state, transit: journey } = game;
  if (!journey) return null;

  if (journey.phase === 'arrived') {
    return (
      <div className="dock">
        {game.showPerf && <PerfReadout />}
        <section className="placard drawer arrival" aria-label="Arrival">
          <h2 className="gazette">{journey.to}</h2>
          <p>
            The wagons roll off on to fresh dirt. Today: <b>{weatherOf(state).name}</b>.
          </p>
          {notices(state).map((n) => (
            <p key={n.id}>
              <b>{n.label}:</b> {n.detail}
            </p>
          ))}
          <p>
            {stopOf(state).date}, {stopOf(state).line}.
          </p>
          {journey.awards.length > 0 && (
            <p className="stub">
              <b>Blue Ribbons won at {journey.from}</b>
              <span>{journey.awards.map(ribbonName).join(', ')}.</span>
              <span>Trophies standing at Winter Quarters: {trophiesWon(state).length}.</span>
            </p>
          )}
          {journey.log.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <div className="actions sticky">
            <button type="button" className="primary" onClick={() => game.openGates()}>
              Open the Gates
            </button>
          </div>
        </section>
      </div>
    );
  }

  const event = journey.halted ? eventOf(journey.halted) : undefined;
  const cars = consist(state).length - 1;

  return (
    <>
      <header className="placard title">
        <h1>SAWDUST</h1>
        <p>Bound for {journey.to}</p>
      </header>
      <div className="dock">
        {game.showPerf && <PerfReadout />}
        {event && (
          <section className="placard drawer stopover" aria-label={event.title}>
            <h2 className="gazette">{event.title}</h2>
            <p>{event.text}</p>
            <div className="chips">
              {event.options.map((option) => (
                <button key={option.id} type="button" disabled={!canChoose(state, journey, option)} onClick={() => game.chooseStopover(option.id)}>
                  {option.label}
                  <small>{effects(optionCost(state, option), option)}</small>
                </button>
              ))}
            </div>
          </section>
        )}
        <nav className="placard bar">
          <div className="status">
            <b>{state.mode === 'sandbox' ? 'Sandbox' : money(state.cash + journey.delta.cash)}</b>
            <span aria-live="polite">
              {cars} cars out of {journey.from}
            </span>
          </div>
          <div className="meter miles">
            <span>The line</span>
            <div className="track" role="progressbar" aria-label="Journey" aria-valuenow={Math.round(journey.progress * 100)}>
              <span style={{ width: `${journey.progress * 100}%` }} />
            </div>
          </div>
          <div className="speeds">
            {SPEEDS.map(([speed, label]) => (
              <button key={speed} type="button" aria-pressed={state.speed === speed} onClick={() => game.setSpeed(speed)}>
                {label}
              </button>
            ))}
          </div>
          <div className="tabs">
            <button type="button" onClick={() => cue('whistle')}>
              Whistle
            </button>
            <button type="button" onClick={() => game.turnBack()}>
              Turn Back
            </button>
          </div>
        </nav>
      </div>
    </>
  );
}
