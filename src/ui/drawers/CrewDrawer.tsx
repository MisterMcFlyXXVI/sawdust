import { acts, performers, roustabouts } from '../../data';
import { starAboveTier, starBarred, starDrain, starOf } from '../../engine/performers';
import { actBanned, actRisksFine } from '../../engine/modifiers';
import { READY, readiness } from '../../engine/simulationTick';
import { Meter } from '../Meter';
import { HIRE_FEE } from '../../engine/store';
import { money, useGame } from '../useGame';

const DOING = { idle: 'Standing by', walk: 'On the move', work: 'Working' } as const;

export function CrewDrawer({ onPatrol }: { onPatrol: () => void }) {
  const game = useGame();
  const { state } = game;
  const member = state.crew.find((c) => c.role === game.selectedRole);
  const info = roustabouts.find((r) => r.id === game.selectedRole);
  const show = state.show;
  const star = starOf(state);
  const act = acts.find((a) => a.id === show.actId);
  const phase = show.phase === 'doors' ? 'Doors open' : show.phase === 'late' ? 'Running late' : 'Performing';

  return (
    <>
      <div className="chips">
        {roustabouts.map((r) => (
          <button key={r.id} type="button" className={game.isHired(r.id) ? undefined : 'vacant'} aria-pressed={game.selectedRole === r.id} onClick={() => game.selectRole(game.selectedRole === r.id ? null : r.id)}>
            {r.name}
          </button>
        ))}
      </div>
      {info && (
        <div className="row">
          <span>
            {info.duty}{' '}
            {member ? <b>{member.state === 'alert' ? 'Hey, Rube!' : DOING[member.anim]}.</b> : <b>Not on the payroll.</b>} {money(info.wagePerMinute)} a minute.
          </span>
          {member ? (
            <>
              <button
                type="button"
                onClick={() => {
                  game.askPatrol();
                  onPatrol();
                }}
              >
                Set Patrol
              </button>
              <button type="button" onClick={() => game.dismiss(info.id)}>
                Dismiss
              </button>
            </>
          ) : (
            <button type="button" disabled={!game.canHire()} onClick={() => game.hire(info.id)}>
              Hire for {money(HIRE_FEE)}
            </button>
          )}
        </div>
      )}
      <label className="row">
        <span>Headline act</span>
        <select value={show.actId} onChange={(event) => game.setAct(event.target.value)}>
          {acts.map((act) => (
            <option key={act.id} value={act.id}>
              {act.name} (Tier {act.tier}){actBanned(state, act) ? ': barred here' : actRisksFine(state, act) ? ': Sunday fine' : ''}
            </option>
          ))}
        </select>
      </label>
      {act && act.tier > state.tier && <p className="warn">This act is above your tier: each performance will cost reputation.</p>}
      <label className="row wide">
        <span>Headline performer</span>
        <select value={state.headliner} onChange={(event) => game.book(event.target.value)}>
          <option value="">No headliner</option>
          {performers.map((p) => (
            <option key={p.id} value={p.id} disabled={p.id !== state.headliner && state.mode !== 'sandbox' && state.cash < p.fee}>
              {p.name}, Tier {p.tier}, ${p.fee}{starAboveTier(state, p.id) ? ' (drain)' : ''}
            </option>
          ))}
        </select>
      </label>
      {star && (
        <p>
          {star.perk} {money(star.wagePerMinute)} a minute. Crowd +{star.crowdPct - 100}%, readiness {star.readiness < 0 ? '' : '+'}{star.readiness}, reputation +{star.prestige} on a thunderous house.
          {starBarred(state) && ' Sits out here: no animals.'}
        </p>
      )}
      {star && starAboveTier(state) && <p className="warn">Reputation drain: the {star.name.toLowerCase()} is above your tier and costs {starDrain(state)} reputation every show.</p>}
      <p>
        {phase}, {Math.max(0, Math.ceil(show.timer))}s.
        {show.lastApplause && ` Last applause: ${show.lastApplause}.`} Acts land best at your tier or one below.
      </p>
      <Meter label="Rigging" value={state.rigging} />
      <Meter label="Canvas" value={state.canvas} />
      <p>{readiness(state) >= READY ? 'Ready for the ring.' : 'Under-prepared: expect a late start.'}</p>
    </>
  );
}
