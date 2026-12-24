import { useState } from 'react';
import { campaigns, modes, tiers } from '../../data';
import { useGame } from '../useGame';

export function ShowDrawer() {
  const game = useGame();
  const { state } = game;
  const [confirming, setConfirming] = useState(false);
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
      <div className="row">
        <span>{confirming ? 'This burns your lot and starts again at Tier 1.' : 'Prologue: the burning big top.'}</span>
        <button
          type="button"
          className="danger"
          disabled={state.prologue > 0}
          onClick={() => {
            if (confirming) game.startPrologue();
            setConfirming(!confirming);
          }}
        >
          {confirming ? 'Yes, Burn It' : 'Burn and Rebrand'}
        </button>
        {confirming && (
          <button type="button" onClick={() => setConfirming(false)}>
            Keep It
          </button>
        )}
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
        <span>Check how each character is jointed.</span>
        <button type="button" onClick={() => game.setInspect({ role: game.selectedRole ?? 'ringmaster', anim: 'idle', facing: 1, guides: true })}>
          Rig Check
        </button>
      </div>
    </>
  );
}
