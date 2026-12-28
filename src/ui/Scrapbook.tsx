import { ribbons, trophies } from '../data';
import { DAYS } from '../engine/modifiers';
import { has, ribbonName, stopOf } from '../engine/tour';
import { ribbonsHere } from '../engine/transit';
import { taste } from './RailMap';
import { useGame } from './useGame';

/** The town's ribbons, the trophies they build and a ticket stub for every town played. */
export function Scrapbook() {
  const game = useGame();
  const { state } = game;
  const { career } = state;
  const stop = stopOf(state);
  const touring = state.mode === 'campaigns';

  return (
    <>
      {state.mode !== 'winter_quarters' && (
        <>
          <p>
            <b>{stop.date}</b>, {stop.line}. The crowd likes {taste(stop)}.
          </p>
          <p>
            <b>Blue Ribbons here</b>
            {!touring && ' (won on Campaign Tour only)'}
          </p>
          {ribbonsHere(state).map((r) => (
            <p key={r.id}>
              <b>{ribbonName(r.id)}</b> {r.won ? 'Won.' : touring && r.met ? 'On track: move on to claim it.' : ribbons.find((x) => x.id === r.id)?.goal}
            </p>
          ))}
        </>
      )}
      <p>
        <b>Trophies at Winter Quarters</b> ({career.ribbons.length} ribbons, {career.played.length} towns)
      </p>
      {trophies.map((t) => (
        <p key={t.id} className={has(state, t.id) ? undefined : 'locked'}>
          <b>{t.name}.</b> {t.perk}{' '}
          {has(state, t.id) ? '' : t.tour ? 'Finish the American tour.' : t.ribbons ? `Win ${t.ribbons} ribbons.` : `Play ${t.stops} towns.`}
        </p>
      ))}
      {(career.best || career.worst) && (
        <>
          <p>
            <b>Broadsheets</b>
          </p>
          {career.best && (
            <p className="stub">
              <b>{career.best.text}</b>
              <span>Best notice, {career.best.town}</span>
            </p>
          )}
          {career.worst && (
            <p className="stub worst">
              <b>{career.worst.text}</b>
              <span>Worst notice, {career.worst.town}</span>
            </p>
          )}
        </>
      )}
      {state.history.length > 0 && (
        <>
          <p>
            <b>Scrapbook</b>
          </p>
          {state.history.map((h) => (
            <p key={`${h.day}-${h.town}`} className="stub">
              <b>{h.town}</b>
              <span>
                {h.date ? `${h.date}. ` : ''}
                {DAYS[h.day % 7]}, {h.weather}, {h.shows} shows.
              </span>
              {!!h.ribbons?.length && <span>Ribbons: {h.ribbons.map(ribbonName).join(', ')}.</span>}
              {h.headline && <span>{h.headline}</span>}
            </p>
          ))}
        </>
      )}
    </>
  );
}
