import { useRef, type PointerEvent } from 'react';
import { structureTypes } from '../../data';
import { typeOf } from '../../engine/grid';
import { stallBonus } from '../../engine/simulationTick';
import { money, useGame } from '../useGame';

interface Props {
  onPicked: () => void;
  onDragging: (dragging: boolean) => void;
}

export function BuildDrawer({ onPicked, onDragging }: Props) {
  const game = useGame();
  const { state } = game;
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null);
  const selected = state.structures.find((s) => s.id === game.selectedId);

  // Drag a card up onto the lot, or tap it and then tap the lot.
  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { x: event.clientX, y: event.clientY, dragging: false };
  };
  const move = (type: string) => (event: PointerEvent<HTMLButtonElement>) => {
    const start = press.current;
    if (!start) return;
    if (!start.dragging && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 14) {
      start.dragging = true;
      game.startPlacing(type);
      onDragging(true);
    }
    if (start.dragging) game.hover(event.clientX, event.clientY);
  };
  const up = (type: string) => (event: PointerEvent<HTMLButtonElement>) => {
    const start = press.current;
    press.current = null;
    if (!start) return;
    if (!start.dragging) {
      game.startPlacing(type);
      onPicked();
      return;
    }
    onDragging(false);
    const drawer = (event.target as HTMLElement).closest('.drawer')?.getBoundingClientRect();
    if (drawer && event.clientY > drawer.top) game.startPlacing(null);
    else {
      game.hover(event.clientX, event.clientY);
      game.drop();
    }
  };
  const cancel = () => {
    if (press.current?.dragging) game.startPlacing(null);
    press.current = null;
    onDragging(false);
  };

  return (
    <>
      <p className="hint">Tap a card, then tap the lot. Or drag a card onto the lot.</p>
      <div className="cards">
        {structureTypes.map((type) => {
          const locked = state.tier < type.tier;
          const barred = type.id === 'menagerie' && state.noAnimals;
          return (
            <button
              key={type.id}
              type="button"
              className="card"
              disabled={locked || barred || !game.canAfford(type.id)}
              onPointerDown={down}
              onPointerMove={move(type.id)}
              onPointerUp={up(type.id)}
              onPointerCancel={cancel}
            >
              <b>{type.name}</b>
              <span>{locked ? `Tier ${type.tier}` : barred ? 'Barred here' : money(game.price(type.id))}</span>
            </button>
          );
        })}
      </div>
      {selected && (
        <div className="row">
          <span>
            <b>{typeOf(selected.type).name}</b>
            {['concession', 'attraction'].includes(typeOf(selected.type).kind) &&
              (stallBonus(state, selected) > 1 ? ' is by the crowd: sales up by half.' : ' is too far off for bonus sales.')}
          </span>
          <button type="button" onClick={() => game.sell(selected.id)}>
            Sell for {money(typeOf(selected.type).cost / 2)}
          </button>
        </div>
      )}
    </>
  );
}
