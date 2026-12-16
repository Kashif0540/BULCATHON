import { describe, expect, it } from 'vitest';
import { FLOWER_IDS, JUNCTIONS, RUN_MS, type FlowerId } from './constants';
import { generatePuzzle } from './puzzle';
import { randomSeed } from './rng';
import { playThrough, solve } from './solver';
import {
  assertPlayable,
  endingFor,
  initialState,
  reducer,
  remainingFor,
  sanitizeRun,
  type Action,
  type GameState,
} from './state';
import { applyInkRule, checkSignature, countGardenMatches, formatClock, gardenSolved, normalizeSignature } from './validate';

const T0 = 1_700_000_000_000;

function run(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce(reducer, state);
}

/** Plays a seed up to (but not including) the final pipe. */
function toFinalPipe(seed: string, now = T0) {
  const s = solve(seed);
  let st = initialState(seed, 'r1');
  st = run(
    st,
    { type: 'START', now, seed, runId: 'r1' },
    { type: 'INTRO_DONE', now: now + 1 },
    { type: 'WINGS_OPENED', now: now + 2 },
    ...s.placement.map(({ cell, flower }) => ({ type: 'PLANT' as const, now: now + 3, cell, flower })),
    { type: 'CHECK_GARDEN', now: now + 4 },
    { type: 'ADVANCE', now: now + 5 },
    { type: 'TOGGLE_DARK', now: now + 6 },
    { type: 'SELECT_TOOL', now: now + 7, tool: 'highlighter' },
    { type: 'WARM', now: now + 8, clause: s.warmClause },
    { type: 'SIGN', now: now + 9, input: s.signature },
    { type: 'ADVANCE', now: now + 10 },
    { type: 'PEEL', now: now + 11 },
    ...[0, 1, 2].map((j) => ({ type: 'CRAWL' as const, now: now + 12 + j, junction: j, flower: s.route[j] })),
  );
  return { st, s };
}

describe('timer', () => {
  it('does not run before Start and shows 05:00', () => {
    const st = initialState('demo', 'r');
    expect(st.run.status).toBe('start');
    expect(st.run.endTime).toBeNull();
    expect(formatClock(remainingFor(st.run, T0 + 999_999))).toBe('05:00');
  });

  it('starts on Start with an absolute end time', () => {
    const st = run(initialState('demo', 'r'), { type: 'START', now: T0, seed: 'demo', runId: 'r' });
    expect(st.run.status).toBe('playing');
    expect(st.run.endTime).toBe(T0 + RUN_MS);
    expect(formatClock(remainingFor(st.run, T0))).toBe('05:00');
    // Even if no tick arrives for 4 minutes (a throttled background tab) the time is right.
    expect(formatClock(remainingFor(st.run, T0 + 240_000))).toBe('01:00');
  });

  it('keeps running across levels (no reset on ADVANCE)', () => {
    const { st } = toFinalPipe('demo');
    expect(st.run.level).toBe(3);
    expect(st.run.endTime).toBe(T0 + RUN_MS);
  });

  it('TICK at the end time moves to timeout', () => {
    let st = run(initialState('demo', 'r'), { type: 'START', now: T0, seed: 'demo', runId: 'r' });
    st = reducer(st, { type: 'TICK', now: T0 + RUN_MS - 1 });
    expect(st.run.status).toBe('playing');
    st = reducer(st, { type: 'TICK', now: T0 + RUN_MS });
    expect(st.run.status).toBe('timeout');
    expect(formatClock(remainingFor(st.run, T0 + RUN_MS))).toBe('00:00');
  });
});

describe('late answers never win', () => {
  it('the final pipe at exactly 00:00 times out instead of winning', () => {
    const { st, s } = toFinalPipe('demo');
    const end = st.run.endTime!;
    const after = reducer(st, { type: 'CRAWL', now: end, junction: 3, flower: s.route[3] });
    expect(after.run.status).toBe('timeout');
    expect(after.stats.escapes).toBe(0);
  });

  it('the final pipe after 00:00 times out instead of winning', () => {
    const { st, s } = toFinalPipe('demo');
    const after = reducer(st, { type: 'CRAWL', now: st.run.endTime! + 5_000, junction: 3, flower: s.route[3] });
    expect(after.run.status).toBe('timeout');
  });

  it('the final pipe 1 ms before 00:00 wins', () => {
    const { st, s } = toFinalPipe('demo');
    const after = reducer(st, { type: 'CRAWL', now: st.run.endTime! - 1, junction: 3, flower: s.route[3] });
    expect(after.run.status).toBe('won');
  });

  it('after timeout every puzzle action is ignored, including the final pipe', () => {
    const { st, s } = toFinalPipe('demo');
    const timedOut = reducer(st, { type: 'TICK', now: st.run.endTime! });
    const tries: Action[] = [
      { type: 'CRAWL', now: T0, junction: 3, flower: s.route[3] },
      { type: 'PLANT', now: T0, cell: 0, flower: 'red' },
      { type: 'SIGN', now: T0, input: s.signature },
      { type: 'HINT', now: T0 },
      { type: 'TOGGLE_DARK', now: T0 },
    ];
    for (const a of tries) {
      const next = reducer(timedOut, a);
      expect(next.run).toBe(timedOut.run);
    }
  });

  it('assertPlayable rejects at and after the end time', () => {
    const st = run(initialState('demo', 'r'), { type: 'START', now: T0, seed: 'demo', runId: 'r' });
    expect(assertPlayable(st, T0 + RUN_MS - 1).ok).toBe(true);
    expect(assertPlayable(st, T0 + RUN_MS).ok).toBe(false);
  });
});

describe('win', () => {
  it('stops the clock and records stats', () => {
    const final = playThrough('demo', T0);
    expect(final.run.status).toBe('won');
    expect(final.run.finishedAt).not.toBeNull();
    const frozen = remainingFor(final.run, final.run.finishedAt!);
    expect(remainingFor(final.run, final.run.finishedAt! + 60_000)).toBe(frozen);
    expect(final.stats.escapes).toBe(1);
    expect(final.stats.bestTimeMs).toBeGreaterThan(0);
    expect(final.run.fragments.a).toEqual(generatePuzzle('demo').fragmentA);
  });

  it('ending titles follow the priority order', () => {
    const base = playThrough('demo', T0).run;
    expect(endingFor(base).id).toBe('gardener');
    expect(endingFor({ ...base, hintsUsed: { 1: 1, 2: 0, 3: 0 } }).id).toBe('reader');
    expect(endingFor({ ...base, hintsUsed: { 1: 1, 2: 0, 3: 0 }, wrongAttempts: { 1: 2, 2: 2, 3: 1 } }).id).toBe('persistent');
    expect(endingFor({ ...base, wrongAttempts: { 1: 5, 2: 0, 3: 0 } }).id).toBe('gardener');
    expect(endingFor({ ...base, finishedAt: base.endTime! - 30_000 }).id).toBe('close-call');
  });
});

describe('locks', () => {
  it('ADVANCE does nothing until the current level is solved', () => {
    let st = run(initialState('demo', 'r'), { type: 'START', now: T0, seed: 'demo', runId: 'r' });
    st = run(st, { type: 'ADVANCE', now: T0 + 1 }, { type: 'ADVANCE', now: T0 + 2 });
    expect(st.run.level).toBe(1);
  });

  it('a tampered saved run cannot skip a level or fake a win', () => {
    const st = run(initialState('demo', 'r'), { type: 'START', now: T0, seed: 'demo', runId: 'r' });
    const tampered = sanitizeRun({ ...st.run, level: 3, status: 'won' });
    expect(tampered.level).toBe(1);
    expect(tampered.status).not.toBe('won');
    expect(tampered.fragments.a).toBeNull();
  });

  it('Level 3 pipes need both fragments: the forward order is always a trap', () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePuzzle(randomSeed());
      p.junctions.forEach((opts, j) => {
        expect(opts).toContain(p.route[j]);
        expect(opts).toContain(p.fragmentA[j]);
        expect(p.route[j]).not.toBe(p.fragmentA[j]);
      });
    }
  });

  it('the wrong order at the pipes floods back to junction 1 and keeps fragments', () => {
    const { st, s } = toFinalPipe('demo');
    const wrong = generatePuzzle('demo').junctions[3].find((f) => f !== s.route[3])!;
    const after = reducer(st, { type: 'CRAWL', now: T0 + 100, junction: 3, flower: wrong });
    expect(after.run.status).toBe('playing');
    expect(after.run.l3.junction).toBe(0);
    expect(after.run.l3.furthest).toBe(3);
    expect(after.run.fragments.a).not.toBeNull();
    expect(after.run.fragments.b).not.toBeNull();
    expect(after.feedback?.text).toMatch(/Dead end at junction 4/);
  });
});

describe('wrong answers', () => {
  it('garden reports only a count and allows retry', () => {
    const seed = 'demo';
    const p = generatePuzzle(seed);
    let st = run(
      initialState(seed, 'r'),
      { type: 'START', now: T0, seed, runId: 'r' },
      { type: 'INTRO_DONE', now: T0 },
      { type: 'WINGS_OPENED', now: T0 },
    );
    const cells = p.garden.plan.flatMap((f, c) => (f ? [c] : []));
    st = reducer(st, { type: 'PLANT', now: T0, cell: cells[0], flower: p.garden.plan[cells[0]] });
    st = reducer(st, { type: 'CHECK_GARDEN', now: T0 });
    expect(st.feedback?.text).toContain('1 of 4 flowers');
    expect(st.run.l1.solved).toBe(false);
    expect(st.run.wrongAttempts[1]).toBe(1);
    expect(st.run.notebook).toContain('wing');
  });

  it('signature feedback distinguishes length from order', () => {
    expect(checkSignature('BACKWARDS', 'backwards')).toEqual({ ok: true });
    expect(checkSignature('LASTTOFIRST', 'last-to first')).toEqual({ ok: true });
    expect(checkSignature('REVERSE', 'REVERS')).toMatchObject({ ok: false, reason: 'length', expectedLength: 7 });
    expect(checkSignature('REVERSE', 'ESREVER')).toMatchObject({ ok: false, reason: 'order' });
    expect(normalizeSignature(' Last - To  First ')).toBe('LASTTOFIRST');
  });

  it('double submit of a correct answer applies once', () => {
    const { st, s } = toFinalPipe('demo');
    const a: Action = { type: 'CRAWL', now: T0 + 50, junction: 3, flower: s.route[3] };
    const once = reducer(st, a);
    const twice = reducer(once, a);
    expect(twice).toBe(once);
    expect(twice.stats.escapes).toBe(1);
  });

  it('a stale tap for an earlier junction is ignored', () => {
    const { st, s } = toFinalPipe('demo');
    const after = reducer(st, { type: 'CRAWL', now: T0 + 50, junction: 2, flower: s.route[2] });
    expect(after).toBe(st);
  });
});

describe('restart', () => {
  it('resets timer, fragments, clues, hints and locks, with a new seed', () => {
    let st = playThrough('demo', T0);
    st = reducer(st, { type: 'RESTART', seed: 'fresh-seed', runId: 'r2' });
    const r = st.run;
    expect(r.status).toBe('start');
    expect(r.endTime).toBeNull();
    expect(r.seed).toBe('fresh-seed');
    expect(r.level).toBe(1);
    expect(r.fragments).toEqual({ a: null, b: null });
    expect(r.notebook).toEqual([]);
    expect(r.hintsUsed).toEqual({ 1: 0, 2: 0, 3: 0 });
    expect(r.l1.wingsSeen || r.l2.revealed || r.l3.peeled || r.dark).toBe(false);
    expect(st.hintOpen).toBeNull();
    expect(formatClock(remainingFor(r, T0))).toBe('05:00');
    expect(st.stats.escapes).toBe(1); // stats survive
  });

  it('restart is only offered after an ending', () => {
    const st = run(initialState('demo', 'r'), { type: 'START', now: T0, seed: 'demo', runId: 'r' });
    expect(reducer(st, { type: 'RESTART', seed: 'x', runId: 'y' })).toBe(st);
  });
});

describe('seeds', () => {
  it('?seed=demo is deterministic', () => {
    expect(JSON.stringify(generatePuzzle('demo'))).toBe(JSON.stringify(generatePuzzle('demo')));
    expect(solve('demo')).toEqual(solve('demo'));
  });

  it('500 random seeds are all solvable through the real reducer', () => {
    for (let i = 0; i < 500; i++) {
      const seed = randomSeed();
      const p = generatePuzzle(seed);
      // Structural checks
      const planted = p.garden.plan.filter(Boolean);
      expect(planted).toHaveLength(4);
      expect(new Set(planted).size).toBe(4);
      expect(p.garden.decoys).toHaveLength(2);
      expect(new Set([...p.garden.flowers, ...p.garden.decoys]).size).toBe(FLOWER_IDS.length);
      expect(p.ink.letters.map((l) => l.char).sort().join('')).toBe(p.ink.word.split('').sort().join(''));
      expect(p.junctions).toHaveLength(JUNCTIONS);
      p.junctions.forEach((opts) => expect(new Set(opts).size).toBe(3));
      expect(p.route).toEqual(applyInkRule(p.fragmentA, p.ink.phrase));
      // Full play
      const final = playThrough(seed, T0);
      expect(final.run.status, `seed ${seed}`).toBe('won');
    }
  });

  it('different seeds give different puzzles', () => {
    const plans = new Set(Array.from({ length: 30 }, () => JSON.stringify(generatePuzzle(randomSeed()).garden)));
    expect(plans.size).toBeGreaterThan(25);
  });
});

describe('garden helpers', () => {
  it('extra flowers in empty soil block a solve but still count matches', () => {
    const plan: (FlowerId | null)[] = [null, 'red', null, 'blue', null, 'green', null, 'purple', null];
    const placement = [...plan];
    expect(gardenSolved(plan, placement)).toBe(true);
    const extra = placement.slice();
    extra[0] = 'yellow';
    expect(gardenSolved(plan, extra)).toBe(false);
    expect(countGardenMatches(plan, extra)).toBe(4);
  });
});
