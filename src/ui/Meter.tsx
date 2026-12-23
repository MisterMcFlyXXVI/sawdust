export function Meter({ label, value }: { label: string; value: number }) {
  return (
    <div className="meter">
      <span>{label}</span>
      <span className="track" role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${Math.min(100, value)}%` }} />
      </span>
      <b>{Math.round(value)}</b>
    </div>
  );
}
