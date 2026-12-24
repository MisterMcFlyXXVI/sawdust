import { useState } from 'react';
import { campaigns, modes, tiers } from '../../data';
import { campaignOf } from '../../engine/modifiers';
import { canStrike } from '../../engine/transit';
import { useGame } from '../useGame';

export function ShowDrawer() {
  const game = useGame();
  const { state } = game;
  const [resetting, setResetting] = useState(false);
  const campaign = campaigns.find((c) => c.id === state.campaignId);

  return (
    <>
      <div className="chips">
        {modes.map((mode) => (
          <button key={mode.id} type="button" aria-pressed={state.mode === mode.id} onClick={() => game.setMode(mode.id)}>
            {mode.name}
          </button>
        ))}
      </div>
      <p>{modes.find((m) => m.id === state.mode)?.summary}</p>
      <div className="chips">
        {campaigns.map((c) => (
          <button key={c.id} type="button" aria-pressed={state.campaignId === c.id} onClick={() => game.setCampaign(c.id)}>
            {c.title}
          </button>
        ))}
      </div>
      {campaign && campaign.stops.length > 0 && (
        <div className="chips">
          {campaign.stops.map((stop, index) => (
            <button key={stop.id} type="button" aria-pressed={state.stopIndex === index} onClick={() => game.setCampaign(campaign.id, index)}>
              {stop.order}. {stop.name}
            </button>
          ))}
        </div>
      )}
      {state.mode === 'sandbox' && (
        <label className="row">
          <span>Sandbox tier</span>
          <select value={state.tier} onChange={(event) => game.setTier(Number(event.target.value))}>
            {tiers.map((t) => (
              <option key={t.id} value={t.tier}>
                {t.tier}. {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {state.mode === 'sandbox' && (
        <>
          <label className="row">
            <span>Sandbox weather</span>
            <select value={state.weatherId} onChange={(event) => game.setRule({ weatherId: event.target.value })}>
              {campaignOf(state).weather.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
          <div className="chips">
            <button type="button" aria-pressed={state.noAnimals} onClick={() => game.setRule({ noAnimals: !state.noAnimals })}>
              No Animals
            </button>
            <button type="button" aria-pressed={state.forceSunday} onClick={() => game.setRule({ forceSunday: !state.forceSunday })}>
              Sunday Law
            </button>
            <button type="button" aria-pressed={state.rival} onClick={() => game.setRule({ rival: !state.rival })}>
              Rival Bills
            </button>
            <button type="button" aria-pressed={state.infamy >= 20} onClick={() => game.setRule({ infamy: state.infamy >= 20 ? 0 : 60 })}>
              Bad Press
            </button>
          </div>
        </>
      )}
      {state.mode !== 'winter_quarters' && (
        <div className="row">
          <span>{canStrike(state) ? 'Take the show train to the next town.' : 'Play one show here before moving on.'}</span>
          <button type="button" disabled={!canStrike(state)} onClick={() => game.strike()}>
            Board the Train
          </button>
        </div>
      )}
      <div className="row">
        <span>The fire, the scandal and a new face. Nothing is lost until you open the new show.</span>
        <button type="button" onClick={() => game.openStory('prologue')}>
          Play Prologue
        </button>
        <button type="button" onClick={() => game.openStory('disguise')}>
          Rebrand
        </button>
      </div>
      <div className="row">
        <span>{resetting ? 'This erases your saved show for good.' : 'Your show is saved on this device as you play.'}</span>
        <button
          type="button"
          className="danger"
          onClick={() => {
            if (resetting) game.reset();
            setResetting(!resetting);
          }}
        >
          {resetting ? 'Yes, Erase' : 'New Show'}
        </button>
        {resetting && (
          <button type="button" onClick={() => setResetting(false)}>
            Keep It
          </button>
        )}
      </div>
      <div className="row">
        <span>Show frames per second on this phone.</span>
        <button type="button" aria-pressed={game.showPerf} onClick={() => game.togglePerf()}>
          Frame Readout
        </button>
      </div>
      <div className="row">
        <span>Check how each character is jointed.</span>
        <button type="button" onClick={() => game.setInspect({ role: game.selectedRole ?? 'ringmaster', anim: 'idle', facing: 1, guides: true })}>
          Rig Check
        </button>
      </div>
    </>
  );
}
