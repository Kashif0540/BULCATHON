import { useEffect, useRef, useState } from 'react';
import { ANNOUNCE_AT_MS, DANGER_MS, WARN_MS } from '../game/constants';
import { remainingFor, type RunState } from '../game/state';
import { formatClock } from '../game/validate';

function spoken(ms: number) {
  return ms >= 60_000 ? `${Math.round(ms / 60_000)} minute${ms >= 120_000 ? 's' : ''} left.` : `${Math.round(ms / 1000)} seconds left!`;
}

/** Big MM:SS countdown, always computed from the absolute end time. */
export function Timer({ run }: { run: RunState }) {
  const [now, setNow] = useState(() => Date.now());
  const [announce, setAnnounce] = useState('');
  const announced = useRef<{ id: string; done: Set<number> } | null>(null);

  useEffect(() => {
    if (run.status !== 'playing') return;
    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      if (t - last >= 200) {
        last = t;
        setNow(Date.now());
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // rAF stops in background tabs; the interval keeps the value fresh enough to
    // announce correctly, and the value is always recomputed from endTime anyway.
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(iv);
    };
  }, [run.status, run.id]);

  const ms = remainingFor(run, now);

  useEffect(() => {
    if (run.status !== 'playing') return;
    if (!announced.current || announced.current.id !== run.id) {
      // Skip thresholds already passed (e.g. after a reload).
      announced.current = { id: run.id, done: new Set(ANNOUNCE_AT_MS.filter((t) => ms <= t - 1500)) };
    }
    for (const t of ANNOUNCE_AT_MS) {
      if (ms <= t && !announced.current.done.has(t)) {
        announced.current.done.add(t);
        setAnnounce(spoken(t));
      }
    }
  }, [ms, run.status, run.id]);

  const danger = run.status === 'playing' && ms <= DANGER_MS;
  const warn = run.status === 'playing' && ms <= WARN_MS && !danger;
  const cls = danger ? 'timer danger' : warn ? 'timer warn' : run.status === 'won' ? 'timer stopped' : 'timer';
  const label =
    run.status === 'won' ? 'Clock stopped' : run.status === 'timeout' ? 'Out of time' : run.status === 'start' ? 'Time limit' : 'Time left';

  return (
    <div className={cls} role="timer" aria-label={`${label}: ${formatClock(ms)}`}>
      <span className="timer-label" aria-hidden="true">
        {label}
      </span>
      <span className="timer-value" aria-hidden="true">
        {(warn || danger) && <span className="timer-icon">⚠</span>}
        {formatClock(ms)}
        {run.status === 'won' && <span className="timer-icon">⏸</span>}
      </span>
      <span className="sr-only" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
