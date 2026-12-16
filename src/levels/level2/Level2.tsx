import { Fragment, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { TOPIC_CLAUSE } from '../../game/state';
import { Dialog } from '../../ui/Dialog';
import { useGame } from '../../ui/GameContext';
import { useSubmitLock } from '../../ui/hooks';

const CLAUSES: { title: string; body: string }[] = [
  {
    title: 'Acceptance of Acceptance',
    body: 'By reading this sentence you agree that you have read it. Scrolling counts as a signature. Not scrolling also counts as a signature.',
  },
  {
    title: 'Cookies',
    body: 'We use cookies to remember you, to forget you, and to remember that we forgot you. Cookies cannot be declined, only accepted in different flavours.',
  },
  {
    title: 'Notifications',
    body: 'You agree to receive notifications about your notifications. Muting them sends a notification confirming that they were muted.',
  },
  {
    title: 'Exits',
    body: 'This tab has no exits. Any button labelled "Exit", "Close" or "✕" is decorative. Please do not chase it.',
  },
  {
    title: 'Data',
    body: 'Your data is stored safely in a place we will never tell anyone about, including you, and including us.',
  },
  {
    title: 'Lemons',
    body: 'When life gives you lemons, NeverClose reserves the right to keep the lemons. Lemon juice may be used for official writing.',
  },
  {
    title: 'Infinite Scroll',
    body: 'This agreement is exactly as long as it needs to be, plus one more paragraph. See the next paragraph.',
  },
  {
    title: 'Autoplay',
    body: 'Something, somewhere, will start playing. You will not be able to find which tab it is in. There is only one tab.',
  },
  {
    title: 'Unsubscribing',
    body: 'To unsubscribe, please subscribe to our Unsubscribe Newsletter, sent daily, forever.',
  },
  {
    title: 'Changes to These Terms',
    body: 'These Terms may change while you read them. Reading them again means you agree to the new ones, which are the same as the old ones.',
  },
];

/** Level 2: "Terms & Conditions". Read it in the dark, warm the right clause, sign. */
export function Level2() {
  const { run, puzzle, playable, dispatch, sfx, reducedMotion } = useGame();
  const [sig, setSig] = useState('');
  const [busy, lock] = useSubmitLock();
  const topRef = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const target = TOPIC_CLAUSE[puzzle.ink.topic];
  const hl = run.tool === 'highlighter' && playable && !run.l2.solved;

  // Signed → the Terms tab "closes", then we loop back to New Tab.
  useEffect(() => {
    if (!run.l2.solved || run.level !== 2) return;
    setClosing(true);
    const t = window.setTimeout(() => dispatch({ type: 'ADVANCE', now: Date.now() }), reducedMotion ? 2200 : 3200);
    return () => window.clearTimeout(t);
  }, [run.l2.solved, run.level, dispatch, reducedMotion]);

  const warm = (n: number) => {
    if (!hl) return;
    sfx('sizzle');
    dispatch({ type: 'WARM', now: Date.now(), clause: n });
  };

  const onClauseKey = (n: number) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      warm(n);
    }
  };

  const onSign = (e: FormEvent) => {
    e.preventDefault();
    lock(() => dispatch({ type: 'SIGN', now: Date.now(), input: sig }));
  };

  const acceptAll = () => {
    sfx('click');
    dispatch({ type: 'ACCEPT_ALL', now: Date.now() });
    const vp = document.querySelector('.viewport');
    vp?.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    topRef.current?.focus({ preventScroll: true });
  };

  return (
    <div className={`level level-2 ${hl ? 'is-highlighting' : ''} ${closing ? 'is-closing' : ''}`}>
      <article className="terms" aria-labelledby="terms-title">
        <div className="terms-head" ref={topRef} tabIndex={-1}>
          <p className="eyebrow">NeverClose Inc. · Legal · Version ∞</p>
          <h2 id="terms-title">Terms &amp; Conditions</h2>
          <p className="muted small">Last updated: just now. And now. And now.</p>
          {hl && (
            <p className="hl-banner" role="status">
              🖍 Highlighter ready: tap or press Enter on a clause to warm it.
            </p>
          )}
        </div>
        <ol className="clauses">
          {CLAUSES.map((c, i) => {
            const n = i + 1;
            const warmed = run.l2.warmed.includes(n);
            const revealedHere = run.l2.revealed && n === target;
            return (
              <Fragment key={n}>
                <li
                  className={`clause ${warmed ? 'is-warmed' : ''} ${revealedHere ? 'is-scorched' : ''}`}
                  role={hl ? 'button' : undefined}
                  tabIndex={hl ? 0 : undefined}
                  aria-label={hl ? `Warm clause ${n}: ${c.title}${warmed ? ' (already warmed)' : ''}` : undefined}
                  onClick={() => warm(n)}
                  onKeyDown={hl ? onClauseKey(n) : undefined}
                >
                  <h3>
                    <span className="clause-num">{n}.</span> {c.title}
                    {warmed && <span className="tag tag-warm"> ✋ warmed</span>}
                  </h3>
                  <p>{c.body}</p>
                  {n === 1 && (
                    <p className="footnote">
                      <span aria-hidden="true">🍋</span> This agreement was written in lemon juice. Some clauses only appear in the dark.
                    </p>
                  )}
                  {revealedHere && (
                    <p className="scorch-row" aria-label={`Scorched letters with numbers: ${puzzle.ink.letters.map((l) => `${l.char} ${l.order}`).join(', ')}`}>
                      {puzzle.ink.letters.map((l, k) => (
                        <span key={k} className="scorch" style={{ ['--k' as string]: k }} aria-hidden="true">
                          {l.char}
                          <sup>{l.order}</sup>
                        </span>
                      ))}
                    </p>
                  )}
                </li>
                {run.dark && n === puzzle.ink.afterClause && (
                  <li className="ink-line" aria-label="Hidden ink">
                    <span>Warm the clause about {puzzle.ink.topic}.</span>
                  </li>
                )}
              </Fragment>
            );
          })}
        </ol>

        <form className="sign" onSubmit={onSign}>
          <label htmlFor="sign-input" className="sign-label">
            ✍ Sign here
          </label>
          <div className="sign-row">
            <input
              id="sign-input"
              className="sign-input"
              value={sig}
              onChange={(e) => setSig(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={!playable || run.l2.solved}
              placeholder="Your signature"
            />
            <button type="submit" className={`btn btn-primary ${run.l2.revealed && !run.l2.solved ? 'pulse' : ''}`} disabled={!playable || busy || run.l2.solved}>
              Sign
            </button>
          </div>
          <button type="button" className="btn btn-accept" onClick={acceptAll} disabled={!playable || run.l2.solved}>
            Accept All
          </button>
        </form>
      </article>

      {closing && run.level === 2 && (
        <div className="overlay overlay-soft">
          <Dialog labelledBy="close-terms" className="card">
            <p className="eyebrow">Fragment B earned: The Ink</p>
            <p className="center ink-word big">{run.fragments.b}</p>
            <h2 id="close-terms">The Terms tab closes… and you are back on New Tab.</h2>
            <p className="muted">Of course you are. But something is different: the page has become an old wall, covered in clutter.</p>
            <button type="button" className="btn btn-primary" onClick={() => dispatch({ type: 'ADVANCE', now: Date.now() })}>
              Look at the wall <span aria-hidden="true">→</span>
            </button>
          </Dialog>
        </div>
      )}
    </div>
  );
}
