import { notices } from '../engine/modifiers';
import { useGame } from './useGame';

/** Small placards for whatever is in force. Tapping one opens the ledger. */
export function TownStrip({ onOpen }: { onOpen: () => void }) {
  const list = notices(useGame().state);
  if (!list.length) return null;
  return (
    <div className="strip" aria-label="Town notices">
      {list.map((n) => (
        <button key={n.id} type="button" className={`notice-tag ${n.id}`} onClick={onOpen}>
          {n.label}
        </button>
      ))}
    </div>
  );
}
