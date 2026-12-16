import { FLOWER_BY_ID } from '../game/constants';
import { endingFor, remainingFor, totalHints, totalWrong, type Stats } from '../game/state';
import type { Settings } from '../game/storage';
import { formatClock } from '../game/validate';
import { Dialog } from './Dialog';
import { FlowerSequence } from './FlowerChip';
import { useGame } from './GameContext';
import { LEVEL_TITLES } from './objective';

export function StatsLine({ stats }: { stats: Stats }) {
  if (stats.plays === 0) return <p className="stats muted">First time here. The tab is waiting.</p>;
  return (
    <p className="stats">
      Plays: {stats.plays} · Escapes: {stats.escapes} · Best: {stats.bestTimeMs !== null ? formatClock(stats.bestTimeMs) : '--:--'} · Last ending:{' '}
      {stats.lastEnding ?? '—'}
    </p>
  );
}

const stateBest = (s: Stats) => (s.bestTimeMs !== null ? ` · Best ${formatClock(s.bestTimeMs)} · Escapes ${s.escapes}/${s.plays}` : '');

interface SettingsProps {
  settings: Settings;
  onSettings: (s: Settings) => void;
  systemReduced: boolean;
}

function SettingsRow({ settings, onSettings, systemReduced }: SettingsProps) {
  const rm = settings.reducedMotion ?? systemReduced;
  return (
    <div className="settings">
      <label className="toggle">
        <input type="checkbox" checked={!settings.muted} onChange={(e) => onSettings({ ...settings, muted: !e.target.checked })} />
        <span>🔊 Sound {settings.muted ? 'off' : 'on'}</span>
      </label>
      <label className="volume">
        <span>Volume</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.volume}
          onChange={(e) => onSettings({ ...settings, volume: Number(e.target.value) })}
          aria-label="Volume"
        />
      </label>
      <label className="toggle">
        <input type="checkbox" checked={rm} onChange={(e) => onSettings({ ...settings, reducedMotion: e.target.checked })} />
        <span>Reduce motion</span>
      </label>
    </div>
  );
}

export function StartScreen(props: SettingsProps & { stats: Stats; onStart: () => void }) {
  return (
    <div className="overlay overlay-start">
      <Dialog labelledBy="start-title" className="card card-start" initialFocus=".btn-start">
        <h1 id="start-title" className="title">
          The Last Tab
        </h1>
        <p className="lede">The last tab won't close. Every exit leads back here.</p>

        <ol className="goal-steps" aria-label="Goal">
          <li>
            <span aria-hidden="true">🧩</span> 3 levels
          </li>
          <li>
            <span aria-hidden="true">🔑</span> 2 fragments
          </li>
          <li>
            <span aria-hidden="true">🚪</span> 1 way out
          </li>
        </ol>

        <p className="rule" role="note">
          <span aria-hidden="true">⏱</span> <strong>05:00</strong>. Starts when you press Start, and never stops.
        </p>

        <p className="controls-line">
          Tap or click anything. Keys: <kbd>H</kbd> hint · <kbd>D</kbd> dark · <kbd>N</kbd> notebook · <kbd>M</kbd> mute
        </p>

        <button type="button" className="btn btn-primary btn-start" onClick={props.onStart}>
          Start <span aria-hidden="true">▶</span>
        </button>

        <details className="more">
          <summary>How to play &amp; settings</summary>
          <ul className="more-list">
            <li>Levels 1 and 2 each give you a fragment. Use both in Level 3.</li>
            <li>Stuck? 💡 Hint nudges you without giving the answer.</li>
            <li>Clues you find are saved in the 📓 notebook (🎒 on mobile).</li>
            <li>Phones: tools are in the bottom bar. Dragging is never required.</li>
            <li>Keyboard: Tab, Enter and arrow keys work everywhere.</li>
          </ul>
          <SettingsRow {...props} />
        </details>

        <StatsLine stats={props.stats} />
      </Dialog>
    </div>
  );
}

export function ResumeScreen({ onResume }: { onResume: () => void }) {
  const { run } = useGame();
  const left = remainingFor(run, Date.now());
  return (
    <div className="overlay">
      <Dialog labelledBy="resume-title" className="card">
        <p className="eyebrow">Welcome back</p>
        <h1 id="resume-title" className="title-sm">
          The clock never stops.
        </h1>
        <p>
          While you were away it kept running. About <strong>{formatClock(left)}</strong> left. You are on Level {run.level}: {LEVEL_TITLES[run.level]}.
        </p>
        <p className="muted">Your fragments, notebook and puzzle progress are exactly where you left them.</p>
        <button type="button" className="btn btn-primary" onClick={onResume}>
          Resume <span aria-hidden="true">▶</span>
        </button>
      </Dialog>
    </div>
  );
}

export function WinScreen({ onRestart }: { onRestart: () => void }) {
  const { run, puzzle, state } = useGame();
  const ending = endingFor(run);
  const left = remainingFor(run, Date.now());
  const taken = (run.finishedAt ?? 0) - (run.startedAt ?? 0);
  const a = run.fragments.a ?? puzzle.fragmentA;
  const sym = (ids: readonly string[]) => ids.map((id) => FLOWER_BY_ID[id as keyof typeof FLOWER_BY_ID].symbol).join(' ');
  const hints = totalHints(run);
  const wrong = totalWrong(run);
  return (
    <div className="overlay overlay-win">
      <div className="sky" aria-hidden="true">
        <div className="rain" />
      </div>
      <Dialog labelledBy="win-title" className="card card-win">
        <p className="eyebrow">You escaped</p>
        <h1 id="win-title" className="title">
          {ending.title}
        </h1>
        <p className="ending-blurb">{ending.blurb}</p>
        <div className="times">
          <div>
            <span className="times-label">Time taken</span>
            <span className="times-value">{formatClock(taken)}</span>
          </div>
          <div>
            <span className="times-label">Time left</span>
            <span className="times-value">{formatClock(left)}</span>
          </div>
        </div>

        <h2 className="recap-title">How you escaped</h2>
        <ol className="recap" aria-label={`How you escaped: garden gave ${sym(a)}; the ${puzzle.ink.topic} clause gave ${puzzle.ink.phrase}; pipes ${sym(puzzle.route)}.`}>
          <li>
            <span className="recap-icon" aria-hidden="true">🦋</span>
            <span className="recap-text">Stopped chasing, grew the garden</span>
            <FlowerSequence ids={a} size="sm" />
          </li>
          <li>
            <span className="recap-icon" aria-hidden="true">🍋</span>
            <span className="recap-text">
              {run.l2.inkSeen ? 'Read the Terms in the dark' : 'Read the Terms'}, warmed “{puzzle.ink.topic}”
            </span>
            <span className="ink-word">{puzzle.ink.phrase}</span>
          </li>
          <li>
            <span className="recap-icon" aria-hidden="true">🪨</span>
            <span className="recap-text">Followed the pipes backwards</span>
            <FlowerSequence ids={puzzle.route} size="sm" arrows />
          </li>
        </ol>

        <button type="button" className="btn btn-primary" onClick={onRestart}>
          Restart <span aria-hidden="true">↻</span>
        </button>
        <p className="stats muted">
          Hints {hints} · Wrong turns {wrong}
          {stateBest(state.stats)}
        </p>
      </Dialog>
    </div>
  );
}

export function TimeoutScreen({ onRestart }: { onRestart: () => void }) {
  const { run } = useGame();
  const frag = (on: boolean) => (on ? 'earned ✔' : 'not earned 🔒');
  return (
    <div className="overlay overlay-timeout">
      <Dialog labelledBy="to-title" className="card card-timeout">
        <p className="eyebrow">Time is up</p>
        <h1 id="to-title" className="title-sm">
          00:00
        </h1>
        <p>The page refreshes. You're back on New Tab, as if nothing happened.</p>
        <ul className="progress-list">
          <li>
            Reached: Level {run.level} / 3, {LEVEL_TITLES[run.level]}
            {run.level === 3 && run.l3.peeled ? `, furthest junction ${Math.min(run.l3.furthest + 1, 4)} / 4` : ''}
          </li>
          <li>Fragment A (Wing Code): {frag(!!run.fragments.a)}</li>
          <li>Fragment B (The Ink): {frag(!!run.fragments.b)}</li>
        </ul>
        <p className="muted small">All puzzles are locked. Restart for a new run with new puzzles.</p>
        <button type="button" className="btn btn-primary" onClick={onRestart}>
          Restart <span aria-hidden="true">↻</span>
        </button>
      </Dialog>
    </div>
  );
}
