import { useState } from 'react';
import { identityOptions, wardrobe } from '../data';
import type { Identity } from '../engine/types';
import { CostumePreview } from './CostumePreview';
import { useGame } from './useGame';

function Choice<T extends string>({ label, options, value, onPick }: { label: string; options: { id: T; name: string }[]; value: T; onPick: (id: T) => void }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="chips">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
            {o.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const named = (names: string[]) => names.map((name) => ({ id: name, name }));

function Disguise() {
  const game = useGame();
  const { state } = game;
  const [showName, setShowName] = useState(state.rebrands ? state.showName : identityOptions.showNames[0]!);
  const [identity, setIdentity] = useState<Identity>(() => ({
    ...state.identity,
    stageName: state.rebrands ? state.identity.stageName : identityOptions.stageNames[0]!,
  }));
  const set = (change: Partial<Identity>) => setIdentity({ ...identity, ...change });

  return (
    <div className="placard card-page">
      <h2>A New Face</h2>
      <p>No one must know you. Choose the name and the clothes of your new outfit.</p>
      <CostumePreview costume={identity} />
      <label className="field">
        <span>Name of the show</span>
        <input value={showName} maxLength={40} onChange={(e) => setShowName(e.target.value)} />
      </label>
      <Choice label="Or pick one" options={named(identityOptions.showNames)} value={showName} onPick={setShowName} />
      <label className="field">
        <span>Your stage name</span>
        <input value={identity.stageName} maxLength={28} onChange={(e) => set({ stageName: e.target.value })} />
      </label>
      <Choice label="Or pick one" options={named(identityOptions.stageNames)} value={identity.stageName} onPick={(stageName) => set({ stageName })} />
      <Choice label="Hat" options={wardrobe.hats} value={identity.hat} onPick={(hat) => set({ hat })} />
      <Choice label="Coat" options={wardrobe.coats} value={identity.coat} onPick={(coat) => set({ coat })} />
      <Choice label="Mask" options={[{ id: 'no', name: 'Bare Face' }, { id: 'yes', name: 'Domino Mask' }]} value={identity.mask ? 'yes' : 'no'} onPick={(m) => set({ mask: m === 'yes' })} />
      <Choice label="Printing colours" options={identityOptions.liveries} value={identity.livery} onPick={(livery) => set({ livery })} />
      <p>Opening the new show starts again at Tier 1. Your present lot is lost.</p>
      <div className="actions">
        <button type="button" onClick={() => game.closeStory()}>
          Keep My Old Show
        </button>
        <button type="button" className="primary" onClick={() => game.rebrand(showName, { ...identity, stageName: identity.stageName.trim() || 'The Stranger' })}>
          Open the Medicine Show
        </button>
      </div>
    </div>
  );
}

export function Story() {
  const game = useGame();
  const step = game.story;
  if (!step) return null;

  if (step === 'disguise') {
    return (
      <div className="story">
        <Disguise />
      </div>
    );
  }

  const skip = (
    <button type="button" onClick={() => game.storyStep('disguise')}>
      Skip the Story
    </button>
  );

  return (
    <div className={`story${step === 'fire' ? ' low' : ''}`}>
      {step === 'prologue' && (
        <div className="placard card-page">
          <h2>The Last Performance</h2>
          <p>
            Summer of 1889. Sawdust, the Most Magnificent Show, plays to eight thousand souls beneath three rings of canvas. You are its master, and tonight every lamp is lit.
          </p>
          <p>Somewhere behind the menagerie, one of them tips over.</p>
          <div className="actions">
            {skip}
            <button type="button" className="primary" onClick={() => game.storyStep('fire')}>
              Raise the Curtain
            </button>
          </div>
        </div>
      )}
      {step === 'fire' && (
        <div className="placard card-page" role="alert">
          <h2>Canvas Fire!</h2>
          <p>The big top is alight. You order the side walls dropped and the band to play on, and walk the crowd out by the front gate.</p>
          <div className="actions">
            {skip}
            <button type="button" className="primary" onClick={() => game.storyStep('scandal')}>
              Clear the Lot
            </button>
          </div>
        </div>
      )}
      {step === 'scandal' && (
        <div className="placard card-page news">
          <p className="masthead">The Evening Courier</p>
          <h2>SHOWMAN FLEES AS EMPIRE BURNS</h2>
          <p className="deck">Insurers Allege Unpaid Premiums. Sheriff Seeks the Proprietor.</p>
          <div className="columns">
            <p>Not a life was lost last night, yet by morning the creditors had gathered where the great tent stood.</p>
            <p>The proprietor of Sawdust has not been seen since. A single wagon, it is said, left by the river road before dawn.</p>
          </div>
          <div className="actions">
            {skip}
            <button type="button" className="primary" onClick={() => game.storyStep('disguise')}>
              Disappear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
