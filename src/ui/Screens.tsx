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
        <p className="eyebrow">NeverClose · 1 tab open</p>
        <h1 id="start-title" className="title">
          The Last Tab
        </h1>
        <div className="story">
          <p>You opened one tab too many. Now only one is left: "New Tab", inside a browser called NeverClose.</p>
          <p>It will not close. Every exit loops back to the same page.</p>
          <p>The internet traps you by making you chase things. Maybe the way out is to stop.</p>
        </div>
        <p className="goal">
          <strong>Goal:</strong> clear 3 linked levels. Levels 1 and 2 each give you a fragment. Use <em>both</em> fragments in Level 3 to escape.
        </p>
        <p className="rule" role="note">
          ⏱ You have <strong>05:00</strong>. The clock starts when you press Start and does not stop, even if you leave the page.
        </p>
        <div className="controls">
          <div>
            <h2>🖱 Desktop</h2>
            <ul>
              <li>Click, or drag where it makes sense</li>
              <li>Keyboard: Tab, Enter, arrow keys</li>
              <li>
                <kbd>H</kbd> hint · <kbd>D</kbd> dark mode · <kbd>N</kbd> notebook · <kbd>M</kbd> mute
              </li>
            </ul>
          </div>
          <div>
            <h2>📱 Mobile</h2>
            <ul>
              <li>Tap everything. Dragging is never required.</li>
              <li>Tools are in the bottom bar.</li>
              <li>🎒 holds your fragments and notebook.</li>
            </ul>
          </div>
        </div>
        <SettingsRow {...props} />
        <button type="button" className="btn btn-primary btn-start" onClick={props.onStart}>
          Start <span aria-hidden="true">▶</span>
        </button>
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
        <p className="eyebrow">You escaped · {ending.title}</p>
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
        <p className="recap">
          You stopped chasing the ✕ and built a garden. The butterflies gave you <FlowerSequence ids={a} size="sm" /> ({sym(a)}).{' '}
          {run.l2.inkSeen ? 'You read the Terms in the dark' : 'You read the Terms'}, warmed the {puzzle.ink.topic} clause and found "{puzzle.ink.phrase}". Behind
          the poster, you followed <FlowerSequence ids={puzzle.route} size="sm" arrows /> ({sym(puzzle.route)}) through the pipes and out into the rain. The last tab
          finally closed.
        </p>
        <p className="muted small">
          Hints used: {hints} · Wrong attempts: {wrong}
          {run.l3.floods > 0 ? ` · Floods survived: ${run.l3.floods}` : ''}
        </p>
        <button type="button" className="btn btn-primary" onClick={onRestart}>
          Restart <span aria-hidden="true">↻</span>
        </button>
        <StatsLine stats={state.stats} />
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
