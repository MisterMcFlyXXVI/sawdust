import { modifierData, roustabouts, tiers } from '../../data';
import { campaignOf, conditionOf, DAYS, notices, weatherOf } from '../../engine/modifiers';
import { oilPerMinute, readiness, tierOf } from '../../engine/simulationTick';
import { EDITOR_FEE, PASTE_OVER_FEE } from '../../engine/store';
import { Meter } from '../Meter';
import { money, useGame } from '../useGame';

export function LedgerDrawer() {
  const game = useGame();
  const { state } = game;
  const next = tiers[state.tier];
  const wages = roustabouts.filter((r) => game.isHired(r.id)).reduce((n, r) => n + r.wagePerMinute, 0) * (state.mode === 'winter_quarters' ? 0.5 : 1);

  const free = state.mode === 'sandbox';
  const inForce = notices(state);

  return (
    <>
      <h2 className="gazette">The {state.rebrands ? state.showName.replace(/^the\s+/i, '') : 'Sawdust'} Gazette</h2>
      <p>
        Presented by <b>{state.identity.stageName}</b>. {DAYS[state.day % 7]}, {weatherOf(state).name}.
      </p>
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
        Ticket {money(tierOf(state).ticketPrice)}. Wages {money(wages)} and lamp oil {money(oilPerMinute(state))} a minute. {state.guests.length} guests on the lot.
      </p>
      {inForce.map((n) => (
        <p key={n.id}>
          <b>{n.label}:</b> {n.detail}
        </p>
      ))}
      <p>{campaignOf(state).ordinances.map((o) => `${o.name}: ${o.summary}`).join(' ')}</p>
      <div className="row">
        <span>The wagon pours{conditionOf(state).drink && (conditionOf(state).drink === state.drink ? ' (just the thing)' : ' (poor sellers today)')}</span>
        {modifierData.drinks.map((d) => (
          <button key={d.id} type="button" aria-pressed={state.drink === d.id} onClick={() => game.setDrink(d.id)}>
            {d.name}
          </button>
        ))}
      </div>
      {(state.rival || state.infamy >= 20) && (
        <div className="chips">
          {state.rival && (
            <button type="button" disabled={!free && state.cash < PASTE_OVER_FEE} onClick={() => game.pasteOver()}>
              Paste Over Their Bills {money(PASTE_OVER_FEE)}
            </button>
          )}
          {state.infamy >= 20 && (
            <button type="button" disabled={!free && state.cash < EDITOR_FEE} onClick={() => game.treatEditor()}>
              Treat the Editor {money(EDITOR_FEE)}
            </button>
          )}
        </div>
      )}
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
