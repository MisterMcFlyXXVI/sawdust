import { useEffect, useState } from 'react';
import { ribbons } from '../data';
import type { Campaign, GeneratedIndex, Stop } from '../data/types';
import { canStrike } from '../engine/transit';
import { campaignOf, endlessOpen, nextStops, ribbonKey, ribbonName, stopKey } from '../engine/tour';
import { loadIndex } from '../renderer/assetLoader';
import { useGame } from './useGame';

const WIDTH = 300;
const ROW = 50;
const HEADING = 22;

/** Rows run down the card by how far along the line a town is; branches sit side by side. */
function layout(campaign: Campaign) {
  const { stops } = campaign;
  const depth = stops.map(() => 0);
  stops.forEach((stop, i) => {
    const onward = stop.next ?? (stops[i + 1] ? [stops[i + 1]!.id] : []);
    for (const id of onward) {
      const to = stops.findIndex((t) => t.id === id);
      if (to > i) depth[to] = Math.max(depth[to]!, depth[i]! + 1);
    }
  });
  let y = 0;
  let act = 0;
  const headings: { y: number; name: string }[] = [];
  const spots: { x: number; y: number }[] = [];
  for (let row = 0; row <= Math.max(...depth); row++) {
    const here = stops.map((stop, i) => ({ stop, i })).filter(({ i }) => depth[i] === row);
    if (here[0] && here[0].stop.act !== act) {
      act = here[0].stop.act;
      headings.push({ y: y + 14, name: `Act ${act}: ${campaign.acts[act - 1] ?? ''}` });
      y += HEADING;
    }
    here.forEach(({ i }, lane) => (spots[i] = { x: (WIDTH * (lane + 1)) / (here.length + 1), y: y + 16 }));
    y += ROW;
  }
  const lines = stops.flatMap((stop, i) =>
    (stop.next ?? (stops[i + 1] ? [stops[i + 1]!.id] : [])).map((id) => ({ from: i, to: stops.findIndex((t) => t.id === id) })),
  );
  return { spots, headings, lines, height: y };
}

const LIKES: Record<string, string> = { patter: 'a good pitch', animal: 'animal acts', aerial: 'aerialists', oddity: 'oddities', loud: 'noise and spectacle' };
export const taste = (stop: Stop) => stop.likes.map((l) => LIKES[l] ?? l).join(' and ');

/** The tour on parchment: where the show has been, and where the line goes next. */
export function RailMap() {
  const game = useGame();
  const { state } = game;
  const campaign = campaignOf(state);
  const { spots, headings, lines, height } = layout(campaign);
  const open = nextStops(state);
  const [picked, setPicked] = useState(open[0] ?? state.stopIndex);
  const [index, setIndex] = useState<GeneratedIndex | null>(null);
  useEffect(() => void loadIndex().then(setIndex), []);

  const art = index?.images[`map_rail_${campaign.id}`];
  const stop = campaign.stops[picked] ?? campaign.stops[0]!;
  const sandbox = state.mode === 'sandbox';
  const boardable = sandbox ? [...new Set([picked, ...open])].filter((i) => i !== state.stopIndex) : open;
  const played = campaign.stops.filter((s) => state.career.played.includes(stopKey(state, s))).length;
  const won = state.career.ribbons.filter((k) => k.startsWith(`${campaign.id}:`)).length;

  return (
    <div className="story">
      <div className="placard card-page rail-map">
        <h2>{campaign.title} by Rail</h2>
        <p className="center">
          {played} of {campaign.stops.length} towns played. {won} Blue Ribbons.
        </p>
        <svg viewBox={`0 0 ${WIDTH} ${height}`} aria-label="Rail map">
          <rect className="parchment" width={WIDTH} height={height} />
          {art ? (
            <image href={`${import.meta.env.BASE_URL}assets/generated/${art.file}`} width={WIDTH} height={height} preserveAspectRatio="xMidYMid slice" opacity="0.4" />
          ) : (
            <path className="river" d={`M20 0 C90 ${height * 0.2} -10 ${height * 0.4} 60 ${height * 0.6} S30 ${height * 0.9} 90 ${height}`} />
          )}
          {lines.map(({ from, to }) => {
            const a = spots[from]!;
            const b = spots[to]!;
            return (
              <g key={`${from}-${to}`}>
                <line className="bed" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
                <line className={from === state.stopIndex && open.includes(to) ? 'tie ahead' : 'tie'} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
              </g>
            );
          })}
          {headings.map((h) => (
            <text key={h.name} className="act" x={WIDTH / 2} y={h.y}>
              {h.name}
            </text>
          ))}
          {campaign.stops.map((s, i) => {
            const { x, y } = spots[i]!;
            const here = i === state.stopIndex;
            const done = state.career.played.includes(stopKey(state, s));
            const kind = here ? 'here' : open.includes(i) ? 'next' : done ? 'done' : '';
            return (
              <g key={s.id} className={`town ${kind}`} role="button" tabIndex={0} aria-label={s.name} onClick={() => setPicked(i)}>
                <rect x={x - 62} y={y - 14} width={124} height={44} className="hit" />
                {i === picked && <circle className="picked" cx={x} cy={y} r={14} />}
                <circle className="dot" cx={x} cy={y} r={9} />
                {done && <path className="tick" d={`M${x - 4} ${y} l3 4 l6 -8`} />}
                <text x={x} y={y + 21}>{s.name}</text>
                {s.ribbons.map((r, n) => (
                  <path key={r} className={state.career.ribbons.includes(ribbonKey(state, r, s)) ? 'ribbon won' : 'ribbon'} d={`M${x + 13 + n * 8} ${y - 8} h5 v11 l-2.5 -3 l-2.5 3 z`} />
                ))}
              </g>
            );
          })}
        </svg>
        <div className="stub">
          <b>{stop.name}</b>
          <span>
            {stop.date}, {stop.line}. {stop.ground[0]!.toUpperCase() + stop.ground.slice(1)} ground.
          </span>
          <span>
            {stop.ordinance.name}: {stop.ordinance.summary}
          </span>
          <span>The crowd likes {taste(stop)}.</span>
          {stop.ribbons.map((r) => (
            <span key={r}>
              <b>{ribbonName(r)}</b>
              {state.career.ribbons.includes(ribbonKey(state, r, stop)) ? ' (won)' : `: ${ribbons.find((x) => x.id === r)?.goal ?? ''}`}
            </span>
          ))}
        </div>
        {endlessOpen(state) && (
          <div className="row">
            <span>Endless Touring Season: the line forks to any two towns.</span>
            <button type="button" aria-pressed={state.career.endless} onClick={() => game.setEndless(!state.career.endless)}>
              Endless
            </button>
          </div>
        )}
        {state.mode !== 'winter_quarters' && !canStrike(state) && <p>Play one show here before the train can leave.</p>}
        <div className="actions sticky">
          <button type="button" onClick={() => game.showMap(false)}>
            Stay Here
          </button>
          {state.mode !== 'winter_quarters' &&
            boardable.map((i) => (
              <button key={i} type="button" className="primary" disabled={!canStrike(state)} onClick={() => game.strike(i)}>
                Board for {campaign.stops[i]!.name}
              </button>
            ))}
        </div>
      </div>
    </div>
  );
}
