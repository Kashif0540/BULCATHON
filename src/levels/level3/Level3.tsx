import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { FLOWER_BY_ID, JUNCTIONS, flowerLabel, type FlowerId } from '../../game/constants';
import { FlowerSequence } from '../../ui/FlowerChip';
import { useGame } from '../../ui/GameContext';
import { useSubmitLock } from '../../ui/hooks';
import landscapeUrl from '../level1/art/landscape.svg';
import { PosterArt } from './Poster';
import { ClockArt, DiscoArt, PixelFestArt, SwitchArt, VentArt } from './WallArt';

/**
 * Level 3: "The Wall". The wall is cluttered: a clock, a crooked picture, a flyer,
 * a vent, a light switch, a sticky note and three posters. Only one poster is
 * loose; the player has to find it, peel it, then crawl the tunnel using both fragments.
 */
export function Level3() {
  const { run, puzzle, playable, dispatch, sfx, say, reducedMotion } = useGame();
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
      sfx('click');
      say('This corner lifts a little under your finger. It isn’t stuck down. Pull it up and to the left, or press Peel.');
    }
  };

  // Flavour reactions for everything on the wall. Each poke cycles through its lines.
  const pokes = useRef<Record<string, number>>({});
  const poke = (id: string, lines: string[]) => {
    if (!playable) return;
    const n = pokes.current[id] ?? 0;
    pokes.current[id] = n + 1;
    sfx('click');
    say(lines[n % lines.length]);
  };
  const [lightsOn, setLightsOn] = useState(true);
  const [frameStraight, setFrameStraight] = useState(false);

  const realPoster = (
    <div className="wall-item wall-poster" key="starlight">
      <div className={`poster ${run.l3.peeled ? 'is-peeled' : ''}`} style={{ ['--peel' as string]: progress }}>
        <button
          type="button"
          className="poster-face"
          aria-label='Poster: "Starlight Parade"'
          disabled={!playable || run.l3.peeled}
          onClick={() => poke('starlight', LINES.starlight)}
        >
          <PosterArt />
        </button>
        <button
          type="button"
          className="corner"
          aria-label='Bottom-right corner of the "Starlight Parade" poster'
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
      <div className="scribble tally" aria-label='Scratched beside the corner: five tally marks and the words "One corner at a time."'>
        <svg viewBox="0 0 50 30" width="34" height="20" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="3" strokeLinecap="round">
            <path d="M6 3 L6 27 M15 3 L15 27 M24 3 L24 27 M33 3 L33 27 M1 22 L39 7" />
          </g>
        </svg>
        <span aria-hidden="true">One corner at a time.</span>
      </div>
      {touched && !run.l3.peeled && (
        <button type="button" className="btn btn-primary btn-peel" onClick={peel} disabled={!playable}>
          Peel <span aria-hidden="true">↖</span>
        </button>
      )}
    </div>
  );

  const decoy = (id: 'pixel' | 'disco', label: string, art: JSX.Element, scribble: string) => (
    <div className="wall-item wall-poster" key={id}>
      <div className="poster poster-glued">
        <button type="button" className="poster-face" aria-label={`Poster: "${label}"`} disabled={!playable} onClick={() => poke(id, LINES[id])}>
          {art}
        </button>
        <button
          type="button"
          className="corner"
          aria-label={`Bottom-right corner of the "${label}" poster`}
          disabled={!playable}
          onClick={() => poke(`${id}-corner`, LINES.glued)}
        >
          <span aria-hidden="true" />
        </button>
      </div>
      <div className="scribble" aria-hidden="true">
        {scribble}
      </div>
    </div>
  );

  // The loose poster's spot on the wall changes with every run.
  const posters = [decoy('pixel', 'Pixel Fest', <PixelFestArt />, 'was here ✌'), decoy('disco', 'Dial-Up Disco', <DiscoArt />, '♪ 56k ♪')];
  posters.splice(puzzle.wall.posterSlot, 0, realPoster);

  return (
    <div className="level level-3">
      <div className="wall">
        {!run.l3.peeled || !posterGone ? (
          <div className={`wall-scene ${lightsOn ? '' : 'lights-off'}`}>
            <span className="graffiti" aria-hidden="true">
              NO EXIT
            </span>
            <div className="wall-grid">
              <div className="wall-item wall-small">
                <button type="button" className="wall-obj obj-clock" aria-label="Wall clock" disabled={!playable} onClick={() => poke('clock', LINES.clock)}>
                  <ClockArt />
                </button>
              </div>
              {posters[0]}
              <div className="wall-item wall-small">
                <button
                  type="button"
                  className={`wall-obj obj-frame ${frameStraight ? 'is-straight' : ''}`}
                  aria-label="Framed picture of a meadow, hanging crooked"
                  disabled={!playable}
                  onClick={() => {
                    setFrameStraight(true);
                    window.setTimeout(() => setFrameStraight(false), 900);
                    poke('frame', LINES.frame);
                  }}
                >
                  <span className="frame-pic" style={{ backgroundImage: `url(${landscapeUrl})` }} />
                </button>
              </div>
              {posters[1]}
              <div className="wall-item wall-small">
                <button type="button" className="wall-obj obj-flyer" aria-label='Flyer: "MISSING"' disabled={!playable} onClick={() => poke('flyer', LINES.flyer)}>
                  <span className="flyer-head">MISSING</span>
                  <span className="flyer-x" aria-hidden="true">
                    ✕
                  </span>
                  <span className="flyer-sub">Last seen fluttering away</span>
                  <span className="flyer-tabs" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, i) => (
                      <span key={i}>✕?</span>
                    ))}
                  </span>
                </button>
              </div>
              <div className="wall-item wall-small">
                <button type="button" className="wall-obj obj-vent" aria-label="Air vent" disabled={!playable} onClick={() => poke('vent', LINES.vent)}>
                  <VentArt />
                </button>
              </div>
              {posters[2]}
              <div className="wall-item wall-small wall-pair">
                <button type="button" className="wall-obj obj-note" aria-label="Sticky note" disabled={!playable} onClick={() => poke('note', LINES.note)}>
                  Tabs are forever ♥
                </button>
                <button
                  type="button"
                  className="wall-obj obj-switch"
                  aria-label="Light switch"
                  aria-pressed={lightsOn}
                  disabled={!playable}
                  onClick={() => {
                    setLightsOn(!lightsOn);
                    sfx('click');
                    say(lightsOn ? 'Click. The bulb fizzles out and the wall goes dim.' : 'Click. The bulb flickers back on.');
                  }}
                >
                  <SwitchArt on={lightsOn} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <Tunnel />
        )}
      </div>
    </div>
  );
}

const LINES: Record<string, string[]> = {
  starlight: [
    'Starlight Parade. One night only, at the Old Pier. The paper is old and doesn’t lie quite flat everywhere.',
    'Balloons, a star, a crowd. Someone has scratched something on the wall right beside it.',
  ],
  pixel: ['Pixel Fest, sold out. Glued flat to the brick.', 'You pick at the edges. This one isn’t going anywhere.'],
  disco: ['Dial-Up Disco, every Friday. Stapled flat, all the way round.', 'The staples hold. 56k beats, zero exits.'],
  glued: ['This corner is glued down tight.', 'You pick at it. Nothing gives.'],
  clock: ['The hands are painted on. It’s always 11:59 here.', 'Tick. Tock. This clock doesn’t move. Yours does.'],
  frame: ['You straighten the picture. It tilts back. Of course it does.', 'A meadow in a frame. Someone misses the outside.'],
  flyer: ['MISSING: one ✕. Last seen fluttering away. Do not chase.', 'You tear off a tab. It just says “✕?”. You put it back.'],
  vent: ['Too narrow to crawl through. Somewhere behind the wall, water drips.', 'A cold draught. There’s space behind this wall.'],
  note: ['A sticky note: “Tabs are forever ♥”.', 'On the back, in tiny writing: “Look behind things.”'],
};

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
