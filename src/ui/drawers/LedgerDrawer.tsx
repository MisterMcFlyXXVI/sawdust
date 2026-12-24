import { roustabouts, tiers } from '../../data';
import { campaignOf, readiness, tierOf, weatherOf } from '../../engine/simulationTick';
import { Meter } from '../Meter';
import { money, useGame } from '../useGame';

export function LedgerDrawer() {
  const game = useGame();
  const { state } = game;
  const next = tiers[state.tier];
  const wages = roustabouts.filter((r) => game.isHired(r.id)).reduce((n, r) => n + r.wagePerMinute, 0) * (state.mode === 'winter_quarters' ? 0.5 : 1);

  return (
    <>
      <div className="row">
        <span>
          Tier {state.tier}: <b>{tierOf(state).name}</b>
        </span>
        <span>
          Cash <b>{state.mode === 'sandbox' ? 'Unlimited' : money(state.cash)}</b>
        </span>
      </div>
      <Meter label="Reputation" value={state.reputation} />
      <Meter label="Buzz" value={state.buzz} />
      <Meter label="Readiness" value={readiness(state)} />
      <p>
        Ticket {money(tierOf(state).ticketPrice)}. Wages {money(wages)} a minute. {state.guests.length} guests on the lot.
      </p>
      <p>
        Weather: {weatherOf(state).name}.{' '}
        {campaignOf(state).ordinances.map((o) => `${o.name}: ${o.summary}`).join(' ')}
      </p>
      {next && state.mode !== 'sandbox' && (
        <div className="row">
          <span>
            Next: <b>{next.name}</b> needs reputation {next.unlockReputation} and {money(next.upgradeCost)}.
          </span>
          <button type="button" disabled={!game.canAdvance()} onClick={() => game.advanceTier()}>
            Advance
          </button>
        </div>
      )}
    </>
  );
}
