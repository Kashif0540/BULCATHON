import { FLOWER_BY_ID, flowerLabel, type FlowerId } from '../game/constants';

/** The 3x3 garden plan drawn on the butterfly's wings (and copied into the notebook). */
export function WingPlan({ plan, size = 30, label = 'Wing sketch: garden plan' }: { plan: readonly (FlowerId | null)[]; size?: number; label?: string }) {
  return (
    <div className="wingplan" role="table" aria-label={label} style={{ ['--cell' as string]: `${size}px` }}>
      {[0, 1, 2].map((r) => (
        <div role="row" className="wingplan-row" key={r}>
          {[0, 1, 2].map((c) => {
            const f = plan[r * 3 + c];
            const name = f ? flowerLabel(f) : 'empty';
            return (
              <div role="cell" key={c} className="wingplan-cell" aria-label={`Row ${r + 1}, column ${c + 1}: ${name}`}>
                {f && (
                  <span className="wingplan-flower" style={{ background: FLOWER_BY_ID[f].color, color: FLOWER_BY_ID[f].ink }} aria-hidden="true">
                    {FLOWER_BY_ID[f].symbol}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
