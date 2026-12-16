/**
 * A solver that plays a run using only information the game shows the player:
 * the wing sketch, the butterflies' landing order, the ink line, the numbered
 * letters, the tunnel clue and the pipe labels. Used by tests to prove that
 * every seed is solvable, and by SOLUTION_KEY generation.
 */
import { JUNCTIONS, type FlowerId } from './constants';
import { generatePuzzle } from './puzzle';
import { TOPIC_CLAUSE, initialState, reducer, type Action, type GameState } from './state';
import { applyInkRule } from './validate';

export interface Solution {
  placement: { cell: number; flower: FlowerId }[];
  fragmentA: FlowerId[];
  warmClause: number;
  signature: string;
  fragmentB: string;
  route: FlowerId[];
}

export function solve(seed: string): Solution {
  const p = generatePuzzle(seed);
  // L1: copy the wing sketch, then read the landing order.
  const placement = p.garden.plan.flatMap((f, cell) => (f ? [{ cell, flower: f }] : []));
  const fragmentA = p.garden.landingOrder;
  // L2: the ink line names a topic; warm that clause; read letters by their numbers.
  const warmClause = TOPIC_CLAUSE[p.ink.topic];
  const signature = [...p.ink.letters].sort((a, b) => a.order - b.order).map((l) => l.char).join('');
  const fragmentB = p.ink.phrase;
  // L3: "The Wing Code names the pipes. The Ink decides the direction."
  const route = applyInkRule(fragmentA, fragmentB);
  return { placement, fragmentA, warmClause, signature, fragmentB, route };
}

/** Drives the real reducer from Start to the final pipe. Returns the final state. */
export function playThrough(seed: string, t0 = 1_000_000, stepMs = 1_000): GameState {
  const s = solve(seed);
  let now = t0;
  let state = initialState(seed, 'test-run');
  const act = (a: Action) => {
    state = reducer(state, a);
    now += stepMs;
  };
  act({ type: 'START', now, seed, runId: 'test-run' });
  act({ type: 'INTRO_DONE', now });
  act({ type: 'WINGS_OPENED', now });
  for (const { cell, flower } of s.placement) act({ type: 'PLANT', now, cell, flower });
  act({ type: 'CHECK_GARDEN', now });
  act({ type: 'ADVANCE', now });
  act({ type: 'TOGGLE_DARK', now });
  act({ type: 'SELECT_TOOL', now, tool: 'highlighter' });
  act({ type: 'WARM', now, clause: s.warmClause });
  act({ type: 'SIGN', now, input: s.signature });
  act({ type: 'ADVANCE', now });
  act({ type: 'PEEL', now });
  for (let j = 0; j < JUNCTIONS; j++) act({ type: 'CRAWL', now, junction: j, flower: s.route[j] });
  return state;
}
