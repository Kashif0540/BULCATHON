import {
  FLOWER_IDS,
  GARDEN_CELLS,
  INK_PHRASES,
  INK_TOPICS,
  JUNCTIONS,
  PLAN_SIZE,
  type FlowerId,
  type InkPhrase,
  type InkTopic,
} from './constants';
import { createRng, pick, randInt, shuffle } from './rng';
import { applyInkRule } from './validate';

export interface InkLetter {
  char: string;
  /** 1-based position in the word: shown as a superscript. */
  order: number;
}

export interface Puzzle {
  seed: string;
  garden: {
    /** 9 cells, row-major. A flower id where the wing plan has a flower, otherwise null. */
    plan: (FlowerId | null)[];
    /** The 4 flowers in the plan. */
    flowers: FlowerId[];
    /** The 2 flowers in the seed tray that are not in the plan. */
    decoys: FlowerId[];
    /** The order the butterflies land on the 4 flowers. This IS Fragment A. */
    landingOrder: FlowerId[];
    /** Which dead bookmark (0-3) the butterfly lands on. */
    bookmark: number;
  };
  fragmentA: FlowerId[];
  ink: {
    topic: InkTopic;
    phrase: InkPhrase;
    /** The phrase with spaces removed: what the player signs. */
    word: string;
    /** The letters in the scrambled order they are drawn in the warmed clause. */
    letters: InkLetter[];
    /** The ink line is drawn after this clause number (1-10). */
    afterClause: number;
  };
  /** The correct pipe at each junction: Fragment A with Fragment B's rule applied. */
  route: FlowerId[];
  /** 4 junctions x 3 pipes, in display order. */
  junctions: FlowerId[][];
  /** Level 3: which of the three poster spots on the wall holds the loose poster (0-2). */
  wall: { posterSlot: number };
}

const cache = new Map<string, Puzzle>();

/**
 * Deterministically builds every answer in a run from its seed.
 * The same seed always gives the same puzzle, so `?seed=demo` is stable.
 */
export function generatePuzzle(seed: string): Puzzle {
  const hit = cache.get(seed);
  if (hit) return hit;

  const rng = createRng(seed);

  // Level 1: four flowers in four of nine cells, two decoys, and a landing order.
  const cells = shuffle(rng, Array.from({ length: GARDEN_CELLS }, (_, i) => i)).slice(0, PLAN_SIZE);
  const tray = shuffle(rng, FLOWER_IDS);
  const flowers = tray.slice(0, PLAN_SIZE);
  const decoys = tray.slice(PLAN_SIZE);
  const plan: (FlowerId | null)[] = Array(GARDEN_CELLS).fill(null);
  cells.forEach((cell, i) => {
    plan[cell] = flowers[i];
  });
  const landingOrder = shuffle(rng, flowers);
  const bookmark = randInt(rng, 4);

  // Level 2: which clause to warm and which "reverse" phrase the ink spells.
  const topic = pick(rng, INK_TOPICS);
  const phrase = pick(rng, INK_PHRASES);
  const word = phrase.replace(/[^A-Z]/g, '');
  const ordered: InkLetter[] = word.split('').map((char, i) => ({ char, order: i + 1 }));
  let letters = shuffle(rng, ordered);
  // Never draw the letters already in reading order; that would skip the decode step.
  if (letters.every((l, i) => l.order === i + 1)) letters = [...letters.slice(1), letters[0]];
  const afterClause = 5 + randInt(rng, 4); // between clauses 5-6 ... 8-9

  // Level 3: the route is Fragment A reversed. Every junction also offers the
  // "forward" pipe as a trap, so Fragment A alone is never enough.
  const route = applyInkRule(landingOrder, phrase);
  const junctions: FlowerId[][] = [];
  for (let j = 0; j < JUNCTIONS; j++) {
    const correct = route[j];
    const forwardTrap = landingOrder[j];
    const others = FLOWER_IDS.filter((id) => id !== correct && id !== forwardTrap);
    junctions.push(shuffle(rng, [correct, forwardTrap, pick(rng, others)]));
  }

  const puzzle: Puzzle = {
    seed,
    garden: { plan, flowers, decoys, landingOrder, bookmark },
    fragmentA: landingOrder,
    ink: { topic, phrase, word, letters, afterClause },
    route,
    junctions,
    // Drawn last so adding it did not change any earlier answer for existing seeds.
    wall: { posterSlot: randInt(rng, 3) },
  };
  cache.set(seed, puzzle);
  if (cache.size > 50) cache.delete(cache.keys().next().value as string);
  return puzzle;
}
