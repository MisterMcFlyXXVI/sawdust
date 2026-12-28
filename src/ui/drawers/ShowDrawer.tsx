import { useState } from 'react';
import { prefs, setPrefs } from '../../audio/sound';
import { paradeBuzz, paradeFee, paradeRank, paradeReady } from '../../engine/spectacle';
import { campaigns, modes, tiers } from '../../data';
import { campaignOf } from '../../engine/modifiers';
import { canStrike } from '../../engine/transit';
import { stopOf } from '../../engine/tour';
import { money, useGame } from '../useGame';

export function ShowDrawer() {
  const game = useGame();
  const { state } = game;
  const [resetting, setResetting] = useState(false);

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
      <div className="row">
        <span>
          At <b>{stopOf(state).name}</b>. {state.mode === 'winter_quarters' ? 'The train waits for spring.' : canStrike(state) ? 'Pick the next town and load up.' : 'Play one show here before moving on.'}
        </span>
        <button type="button" onClick={() => game.showMap(true)}>
          Rail Map
        </button>
      </div>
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
          <span>
            {!paradeRank(state)
              ? 'The Grand Street Parade needs Tier 3 on tour, or Tier 5.'
              : paradeReady(state)
                ? `Grand Street Parade: ${paradeBuzz(state)} buzz, once a town.`
                : 'The parade has marched here.'}
          </span>
          <button type="button" disabled={!paradeReady(state) || (state.mode !== 'sandbox' && state.cash < paradeFee(state))} onClick={() => game.callParade()}>
            Parade {money(paradeFee(state))}
          </button>
        </div>
      )}
      <div className="row">
        <span>Sound. If all is silent, check the ring switch.</span>
        <button
          type="button"
          aria-pressed={!prefs.muted}
          onClick={() => {
            setPrefs({ muted: !prefs.muted });
            game.emit();
          }}
        >
          {prefs.muted ? 'Sound Off' : 'Sound On'}
        </button>
      </div>
      <label className="row volume">
        <span>Volume</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(prefs.volume * 100)}
          onChange={(event) => {
            setPrefs({ volume: Number(event.target.value) / 100 });
            game.emit();
          }}
        />
      </label>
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
