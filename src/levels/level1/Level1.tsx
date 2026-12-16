import { useEffect, useRef, useState } from 'react';
import { FlowerSequence } from '../../ui/FlowerChip';
import { Dialog } from '../../ui/Dialog';
import { useGame } from '../../ui/GameContext';
import { Butterfly } from './Butterfly';
import { Garden } from './Garden';

const BOOKMARKS = [
  { name: 'GeoPages', icon: '🌐' },
  { name: 'Dial-up Café', icon: '☎' },
  { name: 'MyFriendSpace', icon: '★' },
  { name: 'FlashArcade', icon: '⚡' },
];

const QUOTE =
  "If you spend your time chasing butterflies, they'll fly away. But if you spend your time making a beautiful garden, the butterflies will come.";

/** Level 1: "The New Tab". Stop chasing, then make a garden. */
export function Level1() {
  const { run, puzzle, playable, dispatch, say, sfx, reducedMotion } = useGame();
  const heroRef = useRef<HTMLDivElement>(null);
  const bookmarkRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const landingRef = useRef<HTMLButtonElement | null>(null);
  landingRef.current = bookmarkRefs.current[puzzle.garden.bookmark] ?? null;
  const wasSolved = useRef(run.l1.solved);
  const [celebrate, setCelebrate] = useState(false);
  const [showTerms, setShowTerms] = useState(run.l1.solved);

  // Keep the landing ref pointing at the seeded bookmark after mount.
  useEffect(() => {
    landingRef.current = bookmarkRefs.current[puzzle.garden.bookmark] ?? null;
  });

  // Solve → bloom, butterflies land one by one, Fragment A flies to the tray, then the Terms popup.
  useEffect(() => {
    if (run.l1.solved && !wasSolved.current) {
      wasSolved.current = true;
      setCelebrate(true);
      sfx('bloom');
      const ids: number[] = [];
      const step = reducedMotion ? 0 : 750;
      for (let i = 0; i < 4; i++) ids.push(window.setTimeout(() => sfx('flutter'), 600 + i * step));
      ids.push(window.setTimeout(() => sfx('fragment'), 900 + 4 * step));
      ids.push(window.setTimeout(() => setShowTerms(true), reducedMotion ? 900 : 1600 + 4 * step));
      return () => ids.forEach((t) => window.clearTimeout(t));
    }
  }, [run.l1.solved, reducedMotion, sfx]);

  const planted = run.l1.placement.filter(Boolean).length;
  const bloom = run.l1.solved ? 1 : run.l1.wingsSeen ? 0.25 + planted * 0.12 : 0;

  return (
    <div className="level level-1" style={{ ['--bloom' as string]: bloom }}>
      <div className="l1-colour" aria-hidden="true" />
      <div className={`l1-hero ${run.l1.wingsSeen ? 'is-compact' : ''}`} ref={heroRef}>
        <button type="button" className="searchbar" disabled={!playable} onClick={() => say('You searched. Result 1 of 1: New Tab.')}>
          <span aria-hidden="true">🔍</span> Search NeverClose or type a URL
        </button>
        <div className="bookmarks" role="list" aria-label="Bookmarks">
          {BOOKMARKS.map((b, i) => (
            <div role="listitem" key={b.name}>
              <button
                type="button"
                ref={(el) => (bookmarkRefs.current[i] = el)}
                className="bookmark"
                disabled={!playable}
                onClick={() => say(`${b.name}: this bookmark died years ago. 404.`)}
              >
                <span className="bookmark-icon" aria-hidden="true">
                  {b.icon}
                </span>
                <span className="bookmark-name">{b.name}</span>
                <span className="bookmark-dead">dead link</span>
              </button>
            </div>
          ))}
        </div>
        <aside className="tip" aria-label="Tip of the day">
          <p className="tip-head">
            <span aria-hidden="true">💬</span> Tip of the day
          </p>
          <blockquote>{QUOTE}</blockquote>
        </aside>
        {run.l1.introDone && !run.l1.solved && (
          <Butterfly
            areaRef={heroRef}
            landingRef={landingRef}
            plan={puzzle.garden.plan}
            active={playable}
            reducedMotion={reducedMotion}
            onLand={() => {
              sfx('land');
              dispatch({ type: 'WINGS_OPENED', now: Date.now() });
            }}
            onGrab={(n) => {
              if (n === 1) say('It darts away before you can touch it.');
              else if (n >= 3) say("The butterfly: \"You'll never catch me like that.\"");
            }}
            onFlee={() => sfx('flutter')}
          />
        )}
      </div>

      {run.l1.wingsSeen && <Garden celebrate={celebrate} />}

      {run.l1.solved && celebrate && run.fragments.a && (
        <div className="frag-fly" style={{ ['--delay' as string]: reducedMotion ? '0s' : '3.3s' }} aria-hidden="true">
          <FlowerSequence ids={run.fragments.a} size="md" />
        </div>
      )}

      {showTerms && run.level === 1 && playable && (
        <div className="overlay overlay-soft">
          <Dialog labelledBy="terms-pop" className="card popup-terms">
            <p className="eyebrow">Fragment A earned: Wing Code</p>
            {run.fragments.a && (
              <p className="center">
                <FlowerSequence ids={run.fragments.a} size="lg" />
              </p>
            )}
            <h2 id="terms-pop">Before you leave, please accept our updated Terms &amp; Conditions.</h2>
            <p className="muted small">The Wing Code is saved in your fragments tray.</p>
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'ADVANCE', now: Date.now() })}>
              Review the Terms <span aria-hidden="true">→</span>
            </button>
          </Dialog>
        </div>
      )}
    </div>
  );
}
