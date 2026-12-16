import { FLOWER_BY_ID, flowerLabel, type FlowerId } from '../game/constants';

interface Props {
  id: FlowerId;
  size?: 'sm' | 'md' | 'lg';
  /** Show the colour name next to the symbol. */
  label?: boolean;
  decorative?: boolean;
}

/** A flower token: colour + symbol (+ optional name). Colour is never the only cue. */
export function FlowerChip({ id, size = 'md', label = false, decorative = false }: Props) {
  const f = FLOWER_BY_ID[id];
  return (
    <span className={`chip chip-${size}`} aria-label={decorative ? undefined : flowerLabel(id)} aria-hidden={decorative || undefined} role={decorative ? undefined : 'img'}>
      <span className="chip-dot" style={{ background: f.color, color: f.ink }}>
        {f.symbol}
      </span>
      {label && <span className="chip-name">{f.name}</span>}
    </span>
  );
}

export function FlowerSequence({ ids, size = 'md', arrows = false }: { ids: readonly FlowerId[]; size?: 'sm' | 'md' | 'lg'; arrows?: boolean }) {
  return (
    <span className="seq" role="img" aria-label={ids.map(flowerLabel).join(arrows ? ', then ' : ', ')}>
      {ids.map((id, i) => (
        <span key={i} className="seq-item">
          {i > 0 && arrows && <span className="seq-arrow" aria-hidden="true">→</span>}
          <FlowerChip id={id} size={size} decorative />
        </span>
      ))}
    </span>
  );
}
