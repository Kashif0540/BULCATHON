import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { FLOWER_BY_ID, JUNCTIONS, flowerLabel, type FlowerId } from '../../game/constants';
import { FlowerSequence } from '../../ui/FlowerChip';
import { useGame } from '../../ui/GameContext';
import { useSubmitLock } from '../../ui/hooks';
import { PosterArt } from './Poster';

/** Level 3: "The Wall". Peel the poster, then crawl the tunnel using both fragments. */
export function Level3() {
  const { run, playable, dispatch, sfx, say, reducedMotion } = useGame();
  const [progress, setProgress] = useState(0);
  const [touched, setTouched] = useState(false);
  const [posterGone, setPosterGone] = useState(run.l3.peeled);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);

  const peel = () => {
    if (!playable || run.l3.peeled) return;
    sfx('peel');
    setProgress(1);
    dispatch({ type: 'PEEL', now: Date.now() });
  };

  useEffect(() => {
    if (!run.l3.peeled || posterGone) return;
    const t = window.setTimeout(() => setPosterGone(true), reducedMotion ? 50 : 900);
    return () => window.clearTimeout(t);
  }, [run.l3.peeled, posterGone, reducedMotion]);

  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!playable) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    setTouched(true);
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const pulled = (d.x - e.clientX) * 0.7 + (d.y - e.clientY) * 0.7;
    setProgress(Math.max(0, Math.min(1, pulled / 140)));
  };
  const onUp = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (progress > 0.45) peel();
    else {
      setProgress(0);
      if (progress > 0.05) say('It lifts a little, then sticks. Pull further, or press Peel.');
    }
  };
  const onCornerClick = (e: MouseEvent) => {
    if (e.detail === 0) peel(); // keyboard Enter / Space
    else if (progress === 0) {
      setTouched(true);
      say('The corner curls up when you touch it. Drag it up and to the left, or press Peel.');
    }
  };

  return (
    <div className="level level-3">
      <div className="wall">
        {!run.l3.peeled || !posterGone ? (
          <div className="poster-zone">
            <div
              className={`poster ${run.l3.peeled ? 'is-peeled' : ''}`}
              style={{ ['--peel' as string]: progress }}
              role="img"
              aria-label='A concert poster for "Starlight Parade". Its bottom-right corner is curling away from the wall.'
            >
              <PosterArt />
              <button
                type="button"
                className={`corner ${playable && !run.l3.peeled ? 'pulse' : ''}`}
                aria-label="Curled bottom-right corner of the poster. Press Enter to peel, or drag it"
                disabled={!playable || run.l3.peeled}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
                onClick={onCornerClick}
              >
                <span aria-hidden="true" />
              </button>
            </div>
            <div className="tally" aria-label='Scratched beside the corner: five tally marks and the words "One corner at a time."'>
              <span className="tally-marks" aria-hidden="true">
                <svg viewBox="0 0 60 36" width="60" height="36">
                  <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                    <path d="M8 4 L8 32 M18 4 L18 32 M28 4 L28 32 M38 4 L38 32 M2 26 L46 8" />
                  </g>
                </svg>
              </span>
              <span className="scratched" aria-hidden="true">
                One corner at a time.
              </span>
            </div>
            {touched && !run.l3.peeled && (
              <button type="button" className="btn btn-primary btn-peel" onClick={peel} disabled={!playable}>
                Peel <span aria-hidden="true">↖</span>
              </button>
            )}
          </div>
        ) : (
          <Tunnel />
        )}
      </div>
    </div>
  );
}

function Tunnel() {
  const { run, puzzle, playable, dispatch, sfx, reducedMotion } = useGame();
  const [busy, lock] = useSubmitLock(reducedMotion ? 300 : 650);
  const [flooding, setFlooding] = useState(false);
  const pipeRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const floods = useRef(run.l3.floods);
  const j = Math.min(run.l3.junction, JUNCTIONS - 1);
  const options = puzzle.junctions[j];

  useEffect(() => {
    if (run.l3.floods > floods.current) {
      floods.current = run.l3.floods;
      sfx('flood');
      setFlooding(true);
      const t = window.setTimeout(() => setFlooding(false), reducedMotion ? 600 : 1300);
      return () => window.clearTimeout(t);
    }
  }, [run.l3.floods, sfx, reducedMotion]);

  const crawl = (f: FlowerId) =>
    lock(() => {
      if (!playable) return;
      if (f === puzzle.route[run.l3.junction]) sfx('crawl');
      dispatch({ type: 'CRAWL', now: Date.now(), junction: run.l3.junction, flower: f });
    });

  const onKey = (i: number) => (e: KeyboardEvent) => {
    const n = options.length;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      pipeRefs.current[(i + 1) % n]?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      pipeRefs.current[(i + n - 1) % n]?.focus();
    }
  };

  return (
    <section className={`tunnel ${flooding ? 'is-flooding' : ''}`} aria-labelledby="tunnel-title">
      <div className="drips" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="drip" style={{ ['--d' as string]: i }} />
        ))}
      </div>
      <p className="stone-clue">
        <span className="sr-only">Scratched into the stone: </span>"The Wing Code names the pipes. The Ink decides the direction."
      </p>
      <div className="carry" aria-label="What you carry">
        <span className="carry-item">
          <span className="carry-label">A · Wing Code</span>
          {run.fragments.a && <FlowerSequence ids={run.fragments.a} size="sm" />}
        </span>
        <span className="carry-item">
          <span className="carry-label">B · The Ink</span>
          <span className="ink-word">{run.fragments.b}</span>
        </span>
      </div>
      <h2 id="tunnel-title" className="junction-title">
        Junction {j + 1} / {JUNCTIONS}
      </h2>
      <ol className="junction-steps" aria-hidden="true">
        {Array.from({ length: JUNCTIONS }, (_, i) => (
          <li key={i} className={i < run.l3.junction ? 'done' : i === run.l3.junction ? 'here' : ''}>
            {i < run.l3.junction ? '✔' : i + 1}
          </li>
        ))}
      </ol>
      <div className="pipes" role="group" aria-label={`Three pipes at junction ${j + 1}. Arrow keys to choose, Enter to crawl in.`} key={`${j}-${run.l3.floods}`}>
        {options.map((f, i) => {
          const fl = FLOWER_BY_ID[f];
          return (
            <button
              key={f}
              ref={(el) => (pipeRefs.current[i] = el)}
              type="button"
              className="pipe"
              onClick={() => crawl(f)}
              onKeyDown={onKey(i)}
              disabled={!playable || busy || flooding}
              aria-label={`Crawl into the ${flowerLabel(f)} pipe`}
            >
              <span className="pipe-mouth" style={{ borderColor: fl.color }} aria-hidden="true">
                <span className="pipe-sym" style={{ background: fl.color, color: fl.ink }}>
                  {fl.symbol}
                </span>
              </span>
              <span className="pipe-name">
                {fl.name} {fl.symbol}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flood" aria-hidden="true" />
    </section>
  );
}
