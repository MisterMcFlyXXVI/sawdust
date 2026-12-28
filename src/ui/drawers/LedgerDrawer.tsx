import { modifierData, tiers } from '../../data';
import { brewPerMinute, conditionOf, DAYS, drinkSuits, notices, townFee, townPressure, weatherOf } from '../../engine/modifiers';
import { ordinancesOf, seasonOf } from '../../engine/tour';
import { Scrapbook } from '../Scrapbook';
import { AFTERSHOW_TIER, afterShowOpen, ribbonDraw } from '../../engine/spectacle';
import { oilPerMinute, readiness, tierOf, wagesOf } from '../../engine/simulationTick';
import { canStrike, townName } from '../../engine/transit';
import { EDITOR_FEE, PASTE_OVER_FEE } from '../../engine/store';
import { Meter } from '../Meter';
import { money, useGame } from '../useGame';

export function LedgerDrawer() {
  const game = useGame();
  const { state } = game;
  const next = tiers[state.tier];
  const wages = wagesOf(state) * (state.mode === 'winter_quarters' ? 0.5 : 1);

  const free = state.mode === 'sandbox';
  const inForce = notices(state);
  const pasteFee = townFee(state, PASTE_OVER_FEE);
  const editorFee = townFee(state, EDITOR_FEE);
  const bare = (state.rebrands ? state.showName : 'Sawdust').replace(/^the(\s+|$)/i, '') || 'Show';

  return (
    <>
      <h2 className="gazette">The {bare} Gazette</h2>
      <p>
        Presented by <b>{state.identity.stageName}</b>. {DAYS[state.day % 7]} at {state.mode === 'winter_quarters' ? `Winter Quarters, ${seasonOf(state)}` : `${townName(state)}, ${weatherOf(state).name}`}.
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
      {state.mode === 'campaigns' && <Meter label="Town worn out" value={Math.min(100, townPressure(state))} />}
      {state.mode !== 'winter_quarters' && (
        <div className="row">
          <span>{canStrike(state) ? 'Load the train and move to the next town.' : 'Play one show here before moving on.'}</span>
          <button type="button" onClick={() => game.showMap(true)}>
            Strike the Tents
          </button>
        </div>
      )}
      <p>
        Ticket {money(tierOf(state).ticketPrice)}. Wages {money(wages)} lamp oil {money(oilPerMinute(state))} and coal or ice {money(brewPerMinute(state))} a minute. {state.guests.length} guests on the lot.
      </p>
      {state.mode !== 'winter_quarters' && (
        <div className="row">
          <span>
            {afterShowOpen(state)
              ? `After-Show at half price. Blue Ribbons add ${ribbonDraw(state)}%. ${money(state.career.visit.after)} taken here. A dull act costs a little reputation.`
              : `After-Show tickets open at Tier ${AFTERSHOW_TIER}.`}
          </span>
          <button type="button" aria-pressed={state.afterShow} disabled={!afterShowOpen(state)} onClick={() => game.setAfterShow(!state.afterShow)}>
            {state.afterShow ? 'After-Show On' : 'Sell After-Show'}
          </button>
        </div>
      )}
      {inForce.map((n) => (
        <p key={n.id}>
          <b>{n.label}:</b> {n.detail}
        </p>
      ))}
      <p>{ordinancesOf(state).map((o) => `${o.name}: ${o.summary}`).join(' ')}</p>
      <div className="row">
        <span>The wagon pours{conditionOf(state).drink && (drinkSuits(state) ? ' (just the thing)' : ' (poor sellers today)')}</span>
        {modifierData.drinks.map((d) => (
          <button key={d.id} type="button" aria-pressed={state.drink === d.id} onClick={() => game.setDrink(d.id)}>
            {d.name}
          </button>
        ))}
      </div>
      {(state.rival || state.infamy >= 20) && (
        <div className="chips">
          {state.rival && (
            <button type="button" disabled={!free && state.cash < pasteFee} onClick={() => game.pasteOver()}>
              Paste Over Their Bills {money(pasteFee)}, stirs the papers
            </button>
          )}
          {state.infamy >= 20 && (
            <button type="button" disabled={!free && state.cash < editorFee} onClick={() => game.treatEditor()}>
              Treat the Editor {money(editorFee)}, cools the talk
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
      <Scrapbook />
    </>
  );
}
