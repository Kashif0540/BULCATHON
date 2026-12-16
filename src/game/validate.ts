import type { FlowerId } from './constants';

/** How many of the plan's flowers are planted in exactly the right cell. */
export function countGardenMatches(
  plan: readonly (FlowerId | null)[],
  placement: readonly (FlowerId | null)[],
): number {
  let n = 0;
  plan.forEach((want, cell) => {
    if (want !== null && placement[cell] === want) n++;
  });
  return n;
}

/** Solved only when every planned cell matches AND every other cell is empty soil. */
export function gardenSolved(
  plan: readonly (FlowerId | null)[],
  placement: readonly (FlowerId | null)[],
): boolean {
  return plan.every((want, cell) => (placement[cell] ?? null) === want);
}

/** Case, spaces and hyphens never matter when signing. */
export function normalizeSignature(input: string): string {
  return input.toUpperCase().replace(/[\s\-‐-―]+/g, '');
}

export type SignResult =
  | { ok: true }
  | { ok: false; reason: 'empty' | 'length' | 'order'; expectedLength: number };

export function checkSignature(word: string, input: string): SignResult {
  const want = normalizeSignature(word);
  const got = normalizeSignature(input);
  if (got === want) return { ok: true };
  if (got.length === 0) return { ok: false, reason: 'empty', expectedLength: want.length };
  if (got.length !== want.length) return { ok: false, reason: 'length', expectedLength: want.length };
  return { ok: false, reason: 'order', expectedLength: want.length };
}

/**
 * Fragment B's rule. Every phrase in the pool (BACKWARDS, REVERSE, LAST TO FIRST)
 * means "reverse the order", so the route is Fragment A read last to first.
 */
export function applyInkRule(fragmentA: readonly FlowerId[], _phrase: string): FlowerId[] {
  return [...fragmentA].reverse();
}

/** Remaining time, never negative. Always computed from the absolute end time. */
export function remainingMs(endTime: number | null, now: number): number {
  if (endTime === null) return 0;
  return Math.max(0, endTime - now);
}

/** MM:SS, rounding up so the clock reads 05:00 at the start and 00:00 only at the end. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
