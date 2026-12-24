import { acts, roustabouts } from '../../data';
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
