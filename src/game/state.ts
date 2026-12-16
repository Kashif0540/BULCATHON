/**
 * The Last Tab: central game state machine.
 *
 *   start ──START──▶ playing ──(final pipe, in time)──▶ won
 *                       │
 *                       └──(clock reaches 0)──────────▶ timeout
 *   won / timeout ──RESTART──▶ start   (new seed, timer back to 05:00, not running)
 *
 * Every puzzle action carries `now` and goes through `assertPlayable` first, so an
 * answer that arrives at or after the end time can only ever produce a timeout.
 */
import { FLOWER_BY_ID, GARDEN_CELLS, JUNCTIONS, RUN_MS, type FlowerId } from './constants';
import { generatePuzzle, type Puzzle } from './puzzle';
import { checkSignature, countGardenMatches, gardenSolved, remainingMs } from './validate';

export type Status = 'start' | 'playing' | 'won' | 'timeout';
export type Level = 1 | 2 | 3;
export type Tool = 'none' | 'highlighter';
export type NoteId = 'wing' | 'inkLine' | 'inkLetters' | 'tunnel';

export interface RunState {
  v: 1;
  /** Unique per run, used to tell tabs apart. */
  id: string;
  seed: string;
  status: Status;
  startedAt: number | null;
  endTime: number | null;
  finishedAt: number | null;
  level: Level;
  dark: boolean;
  tool: Tool;
  l1: {
    introDone: boolean;
    wingsSeen: boolean;
    placement: (FlowerId | null)[];
    solved: boolean;
  };
  l2: {
    inkSeen: boolean;
    warmed: number[];
    revealed: boolean;
    solved: boolean;
  };
  l3: {
    peeled: boolean;
    junction: number;
    furthest: number;
    floods: number;
    solved: boolean;
  };
  fragments: { a: FlowerId[] | null; b: string | null };
  notebook: NoteId[];
  hintsUsed: Record<Level, number>;
  wrongAttempts: Record<Level, number>;
}

export interface Stats {
  plays: number;
  escapes: number;
  bestTimeMs: number | null;
  lastEnding: string | null;
}

export type Tone = 'info' | 'error' | 'success';
export interface Feedback {
  id: number;
  text: string;
  tone: Tone;
}

export interface GameState {
  run: RunState;
  stats: Stats;
  feedback: Feedback | null;
  /** Level whose hint is currently open, or null. */
  hintOpen: Level | null;
}

export type Action =
  | { type: 'START'; now: number; seed: string; runId: string }
  | { type: 'RESTART'; seed: string; runId: string }
  | { type: 'TICK'; now: number }
  | { type: 'LOAD'; run?: RunState; stats?: Stats }
  | { type: 'INTRO_DONE'; now: number }
  | { type: 'WINGS_OPENED'; now: number }
  | { type: 'PLANT'; now: number; cell: number; flower: FlowerId | null }
  | { type: 'CHECK_GARDEN'; now: number }
  | { type: 'ADVANCE'; now: number }
  | { type: 'TOGGLE_DARK'; now: number }
  | { type: 'SELECT_TOOL'; now: number; tool: Tool }
  | { type: 'WARM'; now: number; clause: number }
  | { type: 'ACCEPT_ALL'; now: number }
  | { type: 'SIGN'; now: number; input: string }
  | { type: 'PEEL'; now: number }
  | { type: 'CRAWL'; now: number; junction: number; flower: FlowerId }
  | { type: 'HINT'; now: number }
  | { type: 'CLOSE_HINT' }
  | { type: 'FEEDBACK'; text: string; tone?: Tone }
  | { type: 'CLEAR_FEEDBACK' };

export const HINTS: Record<Level, string> = {
  1: 'What if you stopped running after it?',
  2: 'Some things only show in a different light, and lemon juice needs warmth.',
  3: 'You already carry everything you need. Read both fragments together.',
};

/**
 * The hint for the player's current situation. Level 3 has two stages: before the
 * poster is found the hint points at the wall, afterwards at the fragments.
 * Neither gives the answer away.
 */
export function hintFor(level: Level, run: RunState): string {
  if (level === 3 && !run.l3.peeled) return 'Not everything on this wall is stuck down properly. Check the edges and corners.';
  return HINTS[level];
}

export const EMPTY_STATS: Stats = { plays: 0, escapes: 0, bestTimeMs: null, lastEnding: null };

export function freshRun(seed: string, runId: string): RunState {
  return {
    v: 1,
    id: runId,
    seed,
    status: 'start',
    startedAt: null,
    endTime: null,
    finishedAt: null,
    level: 1,
    dark: false,
    tool: 'none',
    l1: { introDone: false, wingsSeen: false, placement: Array(GARDEN_CELLS).fill(null), solved: false },
    l2: { inkSeen: false, warmed: [], revealed: false, solved: false },
    l3: { peeled: false, junction: 0, furthest: 0, floods: 0, solved: false },
    fragments: { a: null, b: null },
    notebook: [],
    hintsUsed: { 1: 0, 2: 0, 3: 0 },
    wrongAttempts: { 1: 0, 2: 0, 3: 0 },
  };
}

export function initialState(seed: string, runId: string, stats: Stats = EMPTY_STATS): GameState {
  return { run: freshRun(seed, runId), stats, feedback: null, hintOpen: null };
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

export type Playable = { ok: true } | { ok: false; state: GameState };

/**
 * Every answer check runs this first. If the run is not in play, nothing happens.
 * If the clock has expired (now >= endTime, so a tie goes to the clock), the run
 * moves to timeout and the answer is rejected.
 */
export function assertPlayable(state: GameState, now: number): Playable {
  const { run } = state;
  if (run.status !== 'playing' || run.endTime === null) return { ok: false, state };
  if (now >= run.endTime) return { ok: false, state: toTimeout(state, run.endTime) };
  return { ok: true };
}

function toTimeout(state: GameState, at: number): GameState {
  const run: RunState = { ...state.run, status: 'timeout', finishedAt: at, tool: 'none' };
  const stats: Stats = { ...state.stats, lastEnding: 'Timed out' };
  return { ...state, run, stats, hintOpen: null, feedback: msg(state, 'Time is up. Every puzzle is locked.', 'error') };
}

function toWin(state: GameState, now: number): GameState {
  const run: RunState = {
    ...state.run,
    status: 'won',
    finishedAt: now,
    tool: 'none',
    l3: { ...state.run.l3, junction: JUNCTIONS, furthest: JUNCTIONS, solved: true },
  };
  const taken = now - (run.startedAt ?? now);
  const ending = endingFor(run);
  const best = state.stats.bestTimeMs;
  const stats: Stats = {
    ...state.stats,
    escapes: state.stats.escapes + 1,
    bestTimeMs: best === null ? taken : Math.min(best, taken),
    lastEnding: ending.title,
  };
  return { ...state, run, stats, hintOpen: null, feedback: msg(state, 'You crawled out into the rain. The last tab closed.', 'success') };
}

function msg(state: GameState, text: string, tone: Tone = 'info'): Feedback {
  return { id: (state.feedback?.id ?? 0) + 1, text, tone };
}

function addNote(run: RunState, id: NoteId): NoteId[] {
  return run.notebook.includes(id) ? run.notebook : [...run.notebook, id];
}

/** Ink is "seen" once dark mode is on while the Terms are open. */
function withInkCheck(run: RunState): RunState {
  if (run.level === 2 && run.dark && !run.l2.inkSeen) {
    return { ...run, l2: { ...run.l2, inkSeen: true }, notebook: addNote(run, 'inkLine') };
  }
  return run;
}

/** Highest level the player is allowed to be on, derived only from solved flags. */
export function unlockedLevel(run: RunState): Level {
  if (run.l2.solved && run.l1.solved) return 3;
  if (run.l1.solved) return 2;
  return 1;
}

export function remainingFor(run: RunState, now: number): number {
  if (run.status === 'start') return RUN_MS;
  if (run.status === 'won' && run.finishedAt !== null && run.endTime !== null) return Math.max(0, run.endTime - run.finishedAt);
  if (run.status === 'timeout') return 0;
  return remainingMs(run.endTime, now);
}

export interface Ending {
  id: 'close-call' | 'gardener' | 'persistent' | 'reader';
  title: string;
  blurb: string;
}

export const totalHints = (run: RunState) => run.hintsUsed[1] + run.hintsUsed[2] + run.hintsUsed[3];
export const totalWrong = (run: RunState) => run.wrongAttempts[1] + run.wrongAttempts[2] + run.wrongAttempts[3];

/** Priority: Close Call > Gardener > Persistent One > Reader. */
export function endingFor(run: RunState): Ending {
  const left = run.endTime !== null && run.finishedAt !== null ? run.endTime - run.finishedAt : 0;
  if (left <= 30_000) return { id: 'close-call', title: 'The Close Call', blurb: 'You slipped out with the clock almost at zero.' };
  if (totalHints(run) === 0) return { id: 'gardener', title: 'The Gardener', blurb: 'No hints. You stopped, looked closer and let things grow.' };
  if (totalWrong(run) >= 5) return { id: 'persistent', title: 'The Persistent One', blurb: 'Wrong turns did not stop you. You kept digging.' };
  return { id: 'reader', title: 'The Reader', blurb: 'You read the fine print, including the hints, and it paid off.' };
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'START': {
      if (state.run.status !== 'start') return state;
      const run = freshRun(action.seed, action.runId);
      run.status = 'playing';
      run.startedAt = action.now;
      run.endTime = action.now + RUN_MS;
      return {
        run,
        stats: { ...state.stats, plays: state.stats.plays + 1 },
        hintOpen: null,
        feedback: msg(state, 'The clock is running. Close the last tab.', 'info'),
      };
    }

    case 'RESTART': {
      if (state.run.status !== 'won' && state.run.status !== 'timeout') return state;
      return { run: freshRun(action.seed, action.runId), stats: state.stats, feedback: null, hintOpen: null };
    }

    case 'TICK': {
      const { run } = state;
      if (run.status === 'playing' && run.endTime !== null && action.now >= run.endTime) {
        return toTimeout(state, run.endTime);
      }
      return state;
    }

    case 'LOAD': {
      const run = action.run ? sanitizeRun(action.run) : state.run;
      const stats = action.stats ?? state.stats;
      if (run === state.run && stats === state.stats) return state;
      const sameRun = run.id === state.run.id;
      return { ...state, run, stats, hintOpen: sameRun ? state.hintOpen : null };
    }

    case 'FEEDBACK':
      return { ...state, feedback: msg(state, action.text, action.tone ?? 'info') };

    case 'CLEAR_FEEDBACK':
      return state.feedback ? { ...state, feedback: null } : state;

    case 'CLOSE_HINT':
      return state.hintOpen === null ? state : { ...state, hintOpen: null };

    default:
      return puzzleAction(state, action);
  }
}

/** Every action below changes the puzzle, so all of them are guarded by the clock. */
function puzzleAction(state: GameState, action: Action): GameState {
  if (!('now' in action)) return state;
  const guard = assertPlayable(state, action.now);
  if (!guard.ok) return guard.state;

  const { run } = state;
  const puzzle: Puzzle = generatePuzzle(run.seed);

  switch (action.type) {
    case 'HINT': {
      const level = run.level;
      return {
        ...state,
        run: { ...run, hintsUsed: { ...run.hintsUsed, [level]: run.hintsUsed[level] + 1 } },
        hintOpen: level,
      };
    }

    case 'TOGGLE_DARK': {
      const next = withInkCheck({ ...run, dark: !run.dark });
      const revealed = next.l2.inkSeen && !run.l2.inkSeen;
      return {
        ...state,
        run: next,
        feedback: revealed
          ? msg(state, `Faint amber ink appears between the clauses: "Warm the clause about ${puzzle.ink.topic}." Saved to your notebook.`, 'success')
          : state.feedback,
      };
    }

    case 'SELECT_TOOL': {
      const tool = run.tool === action.tool ? 'none' : action.tool;
      const text =
        tool === 'highlighter'
          ? run.level === 2
            ? 'Highlighter ready. It is warm to the touch. Pick a clause to warm it.'
            : 'Highlighter ready, but there is nothing here to warm.'
          : 'Highlighter put away.';
      return { ...state, run: { ...run, tool }, feedback: msg(state, text) };
    }

    // ----- Level 1 -----
    case 'INTRO_DONE':
      if (run.level !== 1 || run.l1.introDone) return state;
      return {
        ...state,
        run: { ...run, l1: { ...run.l1, introDone: true } },
        feedback: msg(state, "The ✕ jumps off the tab, sprouts wings and flutters away. This tab can't be closed. Not by force, anyway."),
      };

    case 'WINGS_OPENED':
      if (run.level !== 1 || run.l1.wingsSeen || !run.l1.introDone) return state;
      return {
        ...state,
        run: { ...run, l1: { ...run.l1, wingsSeen: true }, notebook: addNote(run, 'wing') },
        feedback: msg(state, 'The butterfly lands on a dead bookmark and opens its wings: a garden plan. Wing sketch saved to your notebook.', 'success'),
      };

    case 'PLANT': {
      if (run.level !== 1 || run.l1.solved || !run.l1.wingsSeen) return state;
      if (action.cell < 0 || action.cell >= GARDEN_CELLS) return state;
      const placement = run.l1.placement.slice();
      placement[action.cell] = action.flower;
      return { ...state, run: { ...run, l1: { ...run.l1, placement } } };
    }

    case 'CHECK_GARDEN': {
      if (run.level !== 1 || run.l1.solved || !run.l1.wingsSeen) return state;
      const { plan } = puzzle.garden;
      if (gardenSolved(plan, run.l1.placement)) {
        return {
          ...state,
          run: { ...run, l1: { ...run.l1, solved: true }, fragments: { ...run.fragments, a: puzzle.fragmentA } },
          feedback: msg(state, `The garden blooms and the butterflies land in order. Fragment A, the Wing Code: ${puzzle.fragmentA.map((f) => FLOWER_BY_ID[f].symbol).join(' ')}.`, 'success'),
        };
      }
      const n = countGardenMatches(plan, run.l1.placement);
      const planted = run.l1.placement.filter(Boolean).length;
      const text =
        n === 4 && planted > 4
          ? 'The butterflies circle… but don\'t land. 4 of 4 flowers are where the butterfly remembers, but some soil should stay empty.'
          : `The butterflies circle… but don't land. ${n} of 4 flowers are where the butterfly remembers.`;
      return {
        ...state,
        run: { ...run, wrongAttempts: { ...run.wrongAttempts, 1: run.wrongAttempts[1] + 1 } },
        feedback: msg(state, text, 'error'),
      };
    }

    case 'ADVANCE': {
      // A level can only be left once it is solved, and never past the unlocked level.
      if (run.level === 1 && run.l1.solved) {
        const next = withInkCheck({ ...run, level: 2, tool: 'none' });
        return { ...state, run: next, hintOpen: null, feedback: msg(state, 'Level 2: Terms & Conditions. Read carefully before you sign.') };
      }
      if (run.level === 2 && run.l2.solved) {
        return { ...state, run: { ...run, level: 3, tool: 'none' }, hintOpen: null, feedback: msg(state, 'Level 3: back on New Tab. But the page has turned into a wall, and it is covered in clutter.') };
      }
      return state;
    }

    // ----- Level 2 -----
    case 'ACCEPT_ALL':
      if (run.level !== 2) return state;
      return { ...state, feedback: msg(state, 'You accepted. Nothing changed. Accepting is how they keep you.') };

    case 'WARM': {
      if (run.level !== 2 || run.l2.solved || run.tool !== 'highlighter') return state;
      const target = TOPIC_CLAUSE[puzzle.ink.topic];
      if (action.clause === target) {
        if (run.l2.revealed) return state;
        return {
          ...state,
          run: { ...run, l2: { ...run.l2, revealed: true }, notebook: addNote(run, 'inkLetters') },
          feedback: msg(state, `Scorched brown letters rise out of the ${puzzle.ink.topic} clause, each with a numbered badge. Saved to your notebook.`, 'success'),
        };
      }
      const warmed = run.l2.warmed.includes(action.clause) ? run.l2.warmed : [...run.l2.warmed, action.clause];
      return { ...state, run: { ...run, l2: { ...run.l2, warmed } }, feedback: msg(state, 'Warm, but nothing appears.', 'error') };
    }

    case 'SIGN': {
      if (run.level !== 2 || run.l2.solved) return state;
      const result = checkSignature(puzzle.ink.word, action.input);
      if (result.ok) {
        return {
          ...state,
          run: { ...run, tool: 'none', l2: { ...run.l2, solved: true }, fragments: { ...run.fragments, b: puzzle.ink.phrase } },
          feedback: msg(state, `Signature accepted. Fragment B, The Ink: "${puzzle.ink.phrase}".`, 'success'),
        };
      }
      if (result.reason === 'empty') return { ...state, feedback: msg(state, 'The signature field is empty.', 'error') };
      const text =
        result.reason === 'length'
          ? `That's not what the ink says. The ink has ${result.expectedLength} letters.`
          : 'Signature rejected. Read the ink in order.';
      return {
        ...state,
        run: { ...run, wrongAttempts: { ...run.wrongAttempts, 2: run.wrongAttempts[2] + 1 } },
        feedback: msg(state, text, 'error'),
      };
    }

    // ----- Level 3 -----
    case 'PEEL':
      if (run.level !== 3 || run.l3.peeled) return state;
      return {
        ...state,
        run: { ...run, l3: { ...run.l3, peeled: true }, notebook: addNote(run, 'tunnel') },
        feedback: msg(state, 'The poster peels away. Behind it, a tunnel. Scratched in the stone: "The Wing Code names the pipes. The Ink decides the direction." Saved to your notebook.', 'success'),
      };

    case 'CRAWL': {
      if (run.level !== 3 || !run.l3.peeled || run.l3.solved) return state;
      if (!run.fragments.a || !run.fragments.b) return state;
      // Ignore stale or duplicated taps that refer to a junction we are no longer at.
      if (action.junction !== run.l3.junction) return state;
      const options = puzzle.junctions[run.l3.junction];
      if (!options.includes(action.flower)) return state;

      if (action.flower === puzzle.route[run.l3.junction]) {
        const junction = run.l3.junction + 1;
        if (junction >= JUNCTIONS) return toWin(state, action.now); // the only win trigger
        return {
          ...state,
          run: { ...run, l3: { ...run.l3, junction, furthest: Math.max(run.l3.furthest, junction) } },
          feedback: msg(state, `You crawl through. Junction ${junction + 1} / ${JUNCTIONS}.`, 'success'),
        };
      }
      const at = run.l3.junction + 1;
      return {
        ...state,
        run: {
          ...run,
          l3: { ...run.l3, junction: 0, floods: run.l3.floods + 1 },
          wrongAttempts: { ...run.wrongAttempts, 3: run.wrongAttempts[3] + 1 },
        },
        feedback: msg(state, `Dead end at junction ${at}. The pipe floods and you crawl back to the entrance.`, 'error'),
      };
    }

    default:
      return state;
  }
}

/** Clause number (1-10) for each ink topic. Must match the Terms document. */
export const TOPIC_CLAUSE: Record<string, number> = { Cookies: 2, Notifications: 3, Exits: 4, Data: 5 };

// ---------------------------------------------------------------------------
// Loading saved runs safely
// ---------------------------------------------------------------------------

/**
 * Repairs a run loaded from storage (or another tab) so it can never skip a lock:
 * the level is capped by what has actually been solved, and fragments are
 * re-derived from the seed rather than trusted from storage.
 */
export function sanitizeRun(raw: RunState): RunState {
  const run: RunState = { ...raw };
  const allowed = unlockedLevel(run);
  if (run.level > allowed) run.level = allowed;
  if (![1, 2, 3].includes(run.level)) run.level = 1;
  const puzzle = generatePuzzle(run.seed);
  run.fragments = {
    a: run.l1.solved ? puzzle.fragmentA : null,
    b: run.l2.solved && run.l1.solved ? puzzle.ink.phrase : null,
  };
  if (!run.l1.solved) run.l2 = { ...run.l2, solved: false, revealed: false };
  if (run.level < 3 || !run.l2.solved) run.l3 = { ...run.l3, solved: false, junction: 0 };
  if (run.status === 'won' && !run.l3.solved && run.level === 3) {
    // A win must have come from the final pipe; anything else is not a win.
    run.status = 'timeout';
  }
  if (run.status === 'won' && run.level !== 3) run.status = 'timeout';
  return run;
}

export function isRunState(x: unknown): x is RunState {
  if (!x || typeof x !== 'object') return false;
  const r = x as Partial<RunState>;
  return (
    r.v === 1 &&
    typeof r.id === 'string' &&
    typeof r.seed === 'string' &&
    (r.status === 'start' || r.status === 'playing' || r.status === 'won' || r.status === 'timeout') &&
    typeof r.level === 'number' &&
    !!r.l1 && Array.isArray(r.l1.placement) && r.l1.placement.length === GARDEN_CELLS &&
    !!r.l2 && Array.isArray(r.l2.warmed) &&
    !!r.l3 && typeof r.l3.junction === 'number' &&
    !!r.hintsUsed && !!r.wrongAttempts && Array.isArray(r.notebook)
  );
}
