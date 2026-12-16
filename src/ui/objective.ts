import type { RunState } from '../game/state';

export const LEVEL_TITLES = { 1: 'The New Tab', 2: 'Terms & Conditions', 3: 'The Wall' } as const;
export const LEVEL_URLS = { 1: 'neverclose://newtab', 2: 'neverclose://terms', 3: 'neverclose://wall' } as const;
export const TAB_TITLES = { 1: 'New Tab', 2: 'Terms & Conditions', 3: 'New Tab' } as const;

/** One line telling the player what to do next. Never gives away an answer. */
export function objectiveFor(run: RunState): string {
  if (run.status === 'won') return 'You escaped.';
  if (run.status === 'timeout') return 'Time is up.';
  if (run.status === 'start') return 'Press Start when you are ready.';
  switch (run.level) {
    case 1:
      if (!run.l1.introDone) return 'Close the last tab: press the ✕ on "New Tab".';
      if (!run.l1.wingsSeen) return 'The ✕ flew off as a butterfly. Get it back… somehow.';
      if (!run.l1.solved) return 'Plant the garden from the wing sketch, then press "Let it grow 🌱".';
      return 'Accept the updated Terms & Conditions.';
    case 2:
      if (!run.l2.revealed) return 'Read the Terms closely. Something is hidden in them.';
      if (!run.l2.solved) return 'Sign with the word the ink spells, in numbered order.';
      return 'Signed. Continue.';
    case 3:
      if (!run.l3.peeled) return 'Search the wall. Something here isn’t quite what it seems.';
      return `Crawl the tunnel: pick the right pipe at each junction (${Math.min(run.l3.junction + 1, 4)} / 4).`;
  }
}
