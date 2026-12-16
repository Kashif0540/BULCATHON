import { useRef } from 'react';
import { JUNCTIONS } from '../game/constants';
import { unlockedLevel, type Level } from '../game/state';
import { FlowerSequence } from './FlowerChip';
import { useGame } from './GameContext';
import { LEVEL_TITLES, LEVEL_URLS, TAB_TITLES, objectiveFor } from './objective';
import { Timer } from './Timer';

const BACK_LINES = ["Back to where? You're already here.", 'There is no back. There is only New Tab.', 'History: New Tab, New Tab, New Tab…'];
const FWD_LINES = ['Forward is just back with confidence.', 'Nothing ahead but this tab.', 'You can’t skip ahead. Solve your way out.'];

/** NeverClose: the fake browser's tab strip and toolbar. */
export function TabStrip({ escaped }: { escaped: boolean }) {
  const { run, playable, dispatch, say, sfx } = useGame();
  const showX = run.status !== 'playing' || (run.level === 1 && !run.l1.introDone);
  const pulse = playable && run.level === 1 && !run.l1.introDone;

  const onClose = () => {
    if (!playable) return;
    sfx('flutter');
    if (run.level === 1 && !run.l1.introDone) dispatch({ type: 'INTRO_DONE', now: Date.now() });
    else say("Still can't close it.");
  };

  return (
    <div className={`tabstrip ${escaped ? 'is-empty' : ''}`}>
      <span className="brand" aria-hidden="true">
        <span className="brand-dot" />
        NeverClose
      </span>
      <div className="tab" role="presentation">
        <span className="tab-favicon" aria-hidden="true">
          {run.level === 2 ? '📄' : '◌'}
        </span>
        <span className="tab-title">{TAB_TITLES[run.level]}</span>
        <button
          type="button"
          className={`tab-x ${showX ? '' : 'is-gone'} ${pulse ? 'pulse' : ''}`}
          onClick={onClose}
          disabled={!playable}
          aria-label={showX ? 'Close tab' : 'Close tab (the ✕ is missing)'}
        >
          <span aria-hidden="true">{showX ? '✕' : ''}</span>
        </button>
      </div>
      <button type="button" className="tab-new" aria-label="New tab" disabled={!playable} onClick={() => say('Another New Tab? It opens… this one.')}>
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

export function Toolbar({ onNotebook, muted, onMute }: { onNotebook: () => void; muted: boolean; onMute: () => void }) {
  const { run, say, sfx } = useGame();
  const n = useRef(0);
  const line = (arr: string[]) => {
    sfx('click');
    say(arr[n.current++ % arr.length]);
  };
  return (
    <div className="toolbar">
      <div className="nav-btns">
        <button type="button" className="icon-btn" aria-label="Back" onClick={() => line(BACK_LINES)}>
          <span aria-hidden="true">←</span>
        </button>
        <button type="button" className="icon-btn" aria-label="Forward" onClick={() => line(FWD_LINES)}>
          <span aria-hidden="true">→</span>
        </button>
      </div>
      <button
        type="button"
        className="address"
        aria-label={`Address bar: ${LEVEL_URLS[run.level]}`}
        onClick={() => say('Every address leads back here. Typing won’t help; looking closer will.')}
      >
        <span className="address-lock" aria-hidden="true">
          🔒
        </span>
        <span className="address-text">{LEVEL_URLS[run.level]}</span>
      </button>
      <div className="tools tools-top">
        <Tools muted={muted} onMute={onMute} onNotebook={onNotebook} variant="top" />
      </div>
    </div>
  );
}

export function Tools({ muted, onMute, onNotebook, variant }: { muted: boolean; onMute: () => void; onNotebook: () => void; variant: 'top' | 'bottom' }) {
  const { run, playable, dispatch, sfx } = useGame();
  const have = (run.fragments.a ? 1 : 0) + (run.fragments.b ? 1 : 0);
  return (
    <>
      <button
        type="button"
        className="tool"
        aria-pressed={run.dark}
        disabled={!playable}
        onClick={() => {
          sfx('dark');
          dispatch({ type: 'TOGGLE_DARK', now: Date.now() });
        }}
        title="Dark mode (D)"
      >
        <span className="tool-icon" aria-hidden="true">🌙</span>
        <span className="tool-label">Dark{run.dark ? ' ✔' : ''}</span>
      </button>
      <button
        type="button"
        className="tool"
        aria-pressed={run.tool === 'highlighter'}
        disabled={!playable}
        onClick={() => {
          sfx('click');
          dispatch({ type: 'SELECT_TOOL', now: Date.now(), tool: 'highlighter' });
        }}
        title="Highlighter"
      >
        <span className="tool-icon" aria-hidden="true">🖍</span>
        <span className="tool-label">Highlight{run.tool === 'highlighter' ? ' ✔' : ''}</span>
      </button>
      <button
        type="button"
        className="tool"
        disabled={!playable}
        onClick={() => dispatch({ type: 'HINT', now: Date.now() })}
        title="Hint (H)"
      >
        <span className="tool-icon" aria-hidden="true">💡</span>
        <span className="tool-label">Hint</span>
      </button>
      <button type="button" className="tool" aria-pressed={!muted} onClick={onMute} title="Sound (M)">
        <span className="tool-icon" aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
        <span className="tool-label">Sound{muted ? ' off' : ''}</span>
      </button>
      <button type="button" className="tool" onClick={onNotebook} title="Notebook and fragments (N)">
        {/* Re-keyed when a clue is saved, so the icon gives a little bump. */}
        <span className={`tool-icon ${run.notebook.length ? 'bump' : ''}`} aria-hidden="true" key={run.notebook.length}>
          {variant === 'bottom' ? '🎒' : '📓'}
        </span>
        <span className="tool-label">
          {variant === 'bottom' ? `Bag ${have}/2` : 'Notebook'}
          <span className="sr-only">: fragments and clues ({have} of 2 fragments)</span>
        </span>
      </button>
    </>
  );
}

function LevelDots({ level, unlocked, status }: { level: Level; unlocked: Level; status: string }) {
  return (
    <ol className="dots" aria-label="Level progress">
      {([1, 2, 3] as Level[]).map((l) => {
        const solved = l < level || (status === 'won' && l === 3);
        const current = l === level && !solved;
        const locked = l > unlocked;
        const s = solved ? 'solved' : current ? 'current' : locked ? 'locked' : 'open';
        return (
          <li key={l} className={`dot dot-${s}`} aria-label={`Level ${l}: ${s}`}>
            <span aria-hidden="true">{solved ? '✔' : current ? '●' : '🔒'}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function FragmentsTray({ compact = false }: { compact?: boolean }) {
  const { run } = useGame();
  return (
    <div className={`tray ${compact ? 'tray-compact' : ''}`} aria-label="Fragments">
      <div className={`slot ${run.fragments.a ? 'slot-on' : ''}`} id="slot-a">
        <span className="slot-name">Fragment A: Wing Code</span>
        <span className="slot-value">
          {run.fragments.a ? <FlowerSequence ids={run.fragments.a} size="sm" /> : <span aria-label="locked">🔒</span>}
        </span>
      </div>
      <div className={`slot ${run.fragments.b ? 'slot-on' : ''}`} id="slot-b">
        <span className="slot-name">Fragment B: The Ink</span>
        <span className="slot-value">{run.fragments.b ? <span className="ink-word">{run.fragments.b}</span> : <span aria-label="locked">🔒</span>}</span>
      </div>
    </div>
  );
}

export function Hud() {
  const { run } = useGame();
  const unlocked = unlockedLevel(run);
  const objective = objectiveFor(run);
  return (
    <div className="hud">
      <div className="hud-level">
        <span className="hud-level-num">
          Level {run.level} / 3
        </span>
        <LevelDots level={run.level} unlocked={unlocked} status={run.status} />
      </div>
      <div className="hud-mid">
        <h1 className="hud-title">{LEVEL_TITLES[run.level]}</h1>
        <p className="hud-objective">
          <span className="objective-arrow" aria-hidden="true">
            ➜
          </span>{' '}
          {objective}
          {run.level === 3 && run.l3.peeled && run.l3.furthest > 0 && run.status === 'playing' && (
            <span className="hud-best"> Furthest: junction {Math.min(run.l3.furthest + 1, JUNCTIONS)}.</span>
          )}
        </p>
      </div>
      <div className="hud-tray">
        <FragmentsTray compact />
      </div>
      <Timer run={run} />
    </div>
  );
}
