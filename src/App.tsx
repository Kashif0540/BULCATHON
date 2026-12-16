import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { audio, type Sfx } from './audio/engine';
import { DANGER_MS } from './game/constants';
import { generatePuzzle } from './game/puzzle';
import { randomSeed } from './game/rng';
import { initialState, reducer, remainingFor, sanitizeRun, type GameState } from './game/state';
import { KEYS, loadRun, loadSettings, loadStats, parseRun, parseStats, saveRun, saveSettings, saveStats, type Settings } from './game/storage';
import { Level1 } from './levels/level1/Level1';
import { Meadow } from './levels/level1/Meadow';
import { Level2 } from './levels/level2/Level2';
import { Level3 } from './levels/level3/Level3';
import { Hud, TabStrip, Toolbar, Tools } from './ui/Chrome';
import { FeedbackBar, HintPanel } from './ui/Feedback';
import { GameContext, type GameCtx } from './ui/GameContext';
import { useInert, useMediaQuery } from './ui/hooks';
import { Notebook } from './ui/Notebook';
import { ResumeScreen, StartScreen, TimeoutScreen, WinScreen } from './ui/Screens';

const DEMO = (() => {
  try {
    return new URLSearchParams(window.location.search).get('seed') === 'demo';
  } catch {
    return false;
  }
})();
const nextSeed = () => (DEMO ? 'demo' : randomSeed());

/** Restores a saved run. A run whose time ran out while the page was closed lands on timeout. */
function boot(): { state: GameState; resume: boolean } {
  const stats = loadStats();
  const saved = loadRun();
  if (saved && saved.status === 'playing') {
    let state: GameState = { run: sanitizeRun(saved), stats, feedback: null, hintOpen: null };
    state = reducer(state, { type: 'TICK', now: Date.now() });
    return { state, resume: state.run.status === 'playing' };
  }
  // No saved run, or the last run already ended: a fresh Start screen.
  return { state: initialState(nextSeed(), randomSeed(), stats), resume: false };
}

export default function App() {
  const booted = useMemo(boot, []);
  const [state, dispatch] = useReducer(reducer, booted.state);
  const [resumePending, setResumePending] = useState(booted.resume);
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const systemReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const reducedMotion = settings.reducedMotion ?? systemReduced;
  const { run } = state;
  const stateRef = useRef(state);
  stateRef.current = state;

  const puzzle = useMemo(() => generatePuzzle(run.seed), [run.seed]);
  const playable = run.status === 'playing' && !resumePending;

  // ---- persistence -------------------------------------------------------
  useEffect(() => saveRun(run), [run]);
  useEffect(() => saveStats(state.stats), [state.stats]);
  useEffect(() => {
    saveSettings(settings);
    audio.setMuted(settings.muted);
    audio.setVolume(settings.volume);
  }, [settings]);

  // ---- multiple tabs -----------------------------------------------------
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEYS.run) {
        const incoming = parseRun(e.newValue);
        if (!incoming) return;
        const cur = stateRef.current.run;
        const changed = incoming.id !== cur.id || incoming.status !== cur.status;
        dispatch({ type: 'LOAD', run: incoming });
        if (changed) {
          setNotice('This run continued in another tab.');
          setNotebookOpen(false);
          if (incoming.status === 'playing' && !audio.ready) setResumePending(true);
        }
      } else if (e.key === KEYS.stats && e.newValue) {
        try {
          dispatch({ type: 'LOAD', stats: parseStats(JSON.parse(e.newValue)) });
        } catch {
          /* ignore */
        }
      } else if (e.key === KEYS.settings) {
        setSettings(loadSettings());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  // ---- clock: timeout check from the absolute end time -------------------
  useEffect(() => {
    if (run.status !== 'playing') {
      audio.setUrgency(false);
      return;
    }
    const check = () => {
      const now = Date.now();
      dispatch({ type: 'TICK', now });
      audio.setUrgency(!resumePending && remainingFor(stateRef.current.run, now) <= DANGER_MS);
    };
    check();
    const iv = window.setInterval(check, 250);
    // Background tabs throttle intervals; re-check the moment we come back.
    const onVis = () => !document.hidden && check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [run.status, run.id, resumePending]);

  // ---- music follows the level and the ending ----------------------------
  const prevStatus = useRef(run.status);
  useEffect(() => {
    const was = prevStatus.current;
    prevStatus.current = run.status;
    if (run.status === 'playing' && !resumePending) audio.playLevel(run.level);
    else if (run.status !== 'playing') audio.playLevel(null);
    if (was === 'playing' && run.status === 'won') audio.play('win');
    if (was === 'playing' && run.status === 'timeout') audio.play('timeout');
  }, [run.status, run.level, resumePending]);

  // Sound effects derived from rule outcomes, so they always match what happened.
  const prevRun = useRef(run);
  useEffect(() => {
    const p = prevRun.current;
    prevRun.current = run;
    if (p.id !== run.id || run.status !== 'playing') return;
    if (run.wrongAttempts[1] > p.wrongAttempts[1] || run.wrongAttempts[2] > p.wrongAttempts[2]) audio.play('wrong');
    if (run.l2.solved && !p.l2.solved) audio.play('fragment');
    if (run.level !== p.level) audio.play('click');
  }, [run]);

  // Each level starts scrolled to the top (the Terms page is long).
  useEffect(() => {
    document.querySelector('.viewport')?.scrollTo({ top: 0 });
  }, [run.level, run.id]);

  const sfx = useCallback((s: Sfx) => audio.play(s), []);
  const say = useCallback((text: string) => dispatch({ type: 'FEEDBACK', text }), []);

  // ---- actions -----------------------------------------------------------
  const start = () => {
    audio.unlock();
    audio.setMuted(settings.muted);
    audio.setVolume(settings.volume);
    dispatch({ type: 'START', now: Date.now(), seed: nextSeed(), runId: randomSeed() });
    setResumePending(false);
  };
  const resume = () => {
    audio.unlock();
    setResumePending(false);
  };
  const restart = () => {
    audio.unlock();
    setNotebookOpen(false);
    dispatch({ type: 'RESTART', seed: nextSeed(), runId: randomSeed() });
  };
  const toggleMute = useCallback(() => {
    setSettings((s) => ({ ...s, muted: !s.muted }));
  }, []);

  // ---- global keyboard shortcuts: H hint, D dark, N notebook, M mute -----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      const k = e.key.toLowerCase();
      const s = stateRef.current;
      const inPlay = s.run.status === 'playing' && !resumePending;
      if (k === 'm') {
        toggleMute();
      } else if (k === 'n' && inPlay) {
        setNotebookOpen((o) => !o);
      } else if (k === 'h' && inPlay) {
        dispatch({ type: 'HINT', now: Date.now() });
      } else if (k === 'd' && inPlay) {
        audio.play('dark');
        dispatch({ type: 'TOGGLE_DARK', now: Date.now() });
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resumePending, toggleMute]);

  useEffect(() => {
    if (run.status !== 'playing') setNotebookOpen(false);
  }, [run.status]);

  const ctx: GameCtx = { state, run, puzzle, playable, dispatch, reducedMotion, sfx, say };
  const levelRef = useInert<HTMLDivElement>(!playable);
  const escaped = run.status === 'won';
  const theme = run.dark && run.status !== 'start' ? 'dark' : 'light';

  return (
    <GameContext.Provider value={ctx}>
      <div className={`app level-theme-${run.level} ${escaped ? 'is-escaped' : ''}`} data-theme={theme} data-rm={reducedMotion ? 'true' : 'false'}>
        <a className="skip" href="#play">
          Skip to the puzzle
        </a>
        <header className="chrome">
          <TabStrip escaped={escaped} />
          <Toolbar onNotebook={() => setNotebookOpen(true)} muted={settings.muted} onMute={toggleMute} />
          <Hud />
        </header>

        <div className="stage-wrap">
        {run.level === 1 && <Meadow />}
        <main className="viewport" id="play" tabIndex={-1}>
          <HintPanel />
          <div className={`level-stage ${!playable ? 'is-locked' : ''}`} ref={levelRef} aria-disabled={!playable || undefined} key={`${run.id}-${run.level}`}>
            {run.level === 1 && <Level1 />}
            {run.level === 2 && <Level2 />}
            {run.level === 3 && <Level3 />}
          </div>
        </main>
        </div>

        <FeedbackBar />
        {notice && (
          <div className="notice" role="status">
            {notice}
          </div>
        )}

        <nav className="actionbar" aria-label="Tools">
          <Tools muted={settings.muted} onMute={toggleMute} onNotebook={() => setNotebookOpen(true)} variant="bottom" />
        </nav>

        {notebookOpen && playable && <Notebook onClose={() => setNotebookOpen(false)} />}

        {run.status === 'start' && (
          <StartScreen stats={state.stats} onStart={start} settings={settings} onSettings={setSettings} systemReduced={systemReduced} />
        )}
        {run.status === 'playing' && resumePending && <ResumeScreen onResume={resume} />}
        {run.status === 'won' && <WinScreen onRestart={restart} />}
        {run.status === 'timeout' && <TimeoutScreen onRestart={restart} />}
      </div>
    </GameContext.Provider>
  );
}
