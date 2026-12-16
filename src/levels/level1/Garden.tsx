import { useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { FLOWERS, FLOWER_BY_ID, flowerLabel, type FlowerId } from '../../game/constants';
import { FlowerChip } from '../../ui/FlowerChip';
import { useGame } from '../../ui/GameContext';
import { useSubmitLock } from '../../ui/hooks';
import { MiniFly } from '../../ui/MiniFly';

/** Step 2: plant the garden from the wing sketch. */
export function Garden({ celebrate }: { celebrate: boolean }) {
  const { run, puzzle, playable, dispatch, sfx, say, reducedMotion } = useGame();
  const [selected, setSelected] = useState<FlowerId | null>(null);
  const [focusCell, setFocusCell] = useState(0);
  const cellRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [busy, lock] = useSubmitLock();
  const placement = run.l1.placement;
  const solved = run.l1.solved;
  const planted = placement.filter(Boolean).length;
  const canAct = playable && !solved;

  const plant = (cell: number, flower: FlowerId | null) => {
    if (!canAct) return;
    sfx(flower ? 'plant' : 'click');
    dispatch({ type: 'PLANT', now: Date.now(), cell, flower });
  };

  const onPlot = (cell: number) => {
    if (!canAct) return;
    setFocusCell(cell);
    if (placement[cell]) {
      say(`Removed the ${flowerLabel(placement[cell] as FlowerId)} flower.`);
      plant(cell, null);
    } else if (selected) {
      plant(cell, selected);
    } else {
      say('Pick a flower from the seed tray first.');
    }
  };

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!canAct) return;
    const r = Math.floor(focusCell / 3);
    const c = focusCell % 3;
    let next = focusCell;
    if (e.key === 'ArrowRight') next = r * 3 + Math.min(2, c + 1);
    else if (e.key === 'ArrowLeft') next = r * 3 + Math.max(0, c - 1);
    else if (e.key === 'ArrowDown') next = Math.min(2, r + 1) * 3 + c;
    else if (e.key === 'ArrowUp') next = Math.max(0, r - 1) * 3 + c;
    else if (/^[1-6]$/.test(e.key)) {
      const f = FLOWERS[Number(e.key) - 1].id;
      setSelected(f);
      say(`Selected ${flowerLabel(f)}.`);
      e.preventDefault();
      return;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (selected) plant(focusCell, selected);
      else if (placement[focusCell]) plant(focusCell, null);
      else say('Pick a flower first: number keys 1 to 6.');
      return;
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      if (placement[focusCell]) plant(focusCell, null);
      return;
    } else return;
    e.preventDefault();
    setFocusCell(next);
    cellRefs.current[next]?.focus();
  };

  const onDrop = (cell: number) => (e: DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') as FlowerId;
    if (FLOWER_BY_ID[id]) plant(cell, id);
  };

  const check = () =>
    lock(() => {
      if (!canAct) return;
      dispatch({ type: 'CHECK_GARDEN', now: Date.now() });
    });

  // Which flower each butterfly lands on, in landing order.
  const landing = puzzle.garden.landingOrder.map((f) => puzzle.garden.plan.indexOf(f));

  return (
    <section className={`garden ${solved ? 'is-solved' : ''}`} aria-labelledby="garden-title">
      <h2 id="garden-title" className="section-title">
        🌱 Your garden
      </h2>
      <p className="muted small">
        {solved
          ? 'The butterflies remember. They land one at a time.'
          : 'Pick a flower, then a plot. Tap a planted plot to dig it up. Keyboard: arrows move, 1–6 pick, Enter plants, Backspace clears.'}
      </p>

      <div className="garden-layout">
        <div
          className="plots"
          role="grid"
          aria-label="Garden: 3 by 3 soil plots"
          onKeyDown={onGridKey}
          style={{ ['--stagger' as string]: reducedMotion ? '0s' : '0.75s' }}
        >
          {[0, 1, 2].map((r) => (
            <div role="row" className="plots-row" key={r}>
              {[0, 1, 2].map((c) => {
                const cell = r * 3 + c;
                const f = placement[cell];
                const landIndex = solved ? landing.indexOf(cell) : -1;
                return (
                  <div role="gridcell" key={c} className="plot-cell">
                    <button
                      ref={(el) => (cellRefs.current[cell] = el)}
                      type="button"
                      className={`plot ${f ? 'has-flower' : ''} ${solved && f ? 'bloom' : ''}`}
                      tabIndex={cell === focusCell ? 0 : -1}
                      onClick={() => onPlot(cell)}
                      onFocus={() => setFocusCell(cell)}
                      onDragOver={(e) => canAct && e.preventDefault()}
                      onDrop={onDrop(cell)}
                      disabled={!playable}
                      aria-disabled={solved || undefined}
                      aria-label={`Plot row ${r + 1}, column ${c + 1}: ${f ? flowerLabel(f) : 'empty soil'}`}
                    >
                      {f ? <FlowerChip id={f} size="lg" decorative /> : <span className="soil" aria-hidden="true" />}
                    </button>
                    {landIndex >= 0 && (
                      <span
                        className={`lander ${celebrate ? 'animate' : ''}`}
                        style={{ ['--i' as string]: landIndex }}
                        aria-hidden="true"
                      >
                        <MiniFly />
                        <span className="lander-badge">
                          {landIndex + 1} {FLOWER_BY_ID[f as FlowerId].symbol}
                        </span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {!solved && (
          <div className="seed-tray" role="radiogroup" aria-label="Seed tray: 6 flowers">
            {FLOWERS.map((f, i) => (
              <button
                key={f.id}
                type="button"
                role="radio"
                aria-checked={selected === f.id}
                className={`seed ${selected === f.id ? 'is-selected' : ''}`}
                draggable={canAct}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', f.id);
                  setSelected(f.id);
                }}
                onClick={() => {
                  setSelected(selected === f.id ? null : f.id);
                  sfx('click');
                }}
                disabled={!playable}
                aria-label={`${i + 1}: ${flowerLabel(f.id)}`}
              >
                <span className="seed-key" aria-hidden="true">
                  {i + 1}
                </span>
                <FlowerChip id={f.id} size="md" label decorative />
              </button>
            ))}
          </div>
        )}
      </div>

      {!solved && (
        <button
          type="button"
          className={`btn btn-primary btn-grow ${planted >= 4 ? 'pulse' : ''}`}
          onClick={check}
          disabled={!playable || busy}
        >
          Let it grow <span aria-hidden="true">🌱</span>
        </button>
      )}
    </section>
  );
}
