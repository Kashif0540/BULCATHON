import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Locks a submit button while its action is processed, so a double click or a
 * double tap cannot apply anything twice. The reducer is also idempotent, so
 * this is a second line of defence.
 */
export function useSubmitLock(ms = 450) {
  const [busy, setBusy] = useState(false);
  const lockRef = useRef(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = useCallback(
    (fn: () => void) => {
      if (lockRef.current) return;
      lockRef.current = true;
      setBusy(true);
      try {
        fn();
      } finally {
        timer.current = window.setTimeout(() => {
          lockRef.current = false;
          setBusy(false);
        }, ms);
      }
    },
    [ms],
  );
  return [busy, run] as const;
}

export function useMediaQuery(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [match, setMatch] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [query]);
  return match;
}

/** Sets or clears the `inert` attribute (not yet typed in React 18). */
export function useInert<T extends HTMLElement>(inert: boolean) {
  const ref = useRef<T>(null);
  // No dependency list: the element may be re-mounted (new run or level) while
  // `inert` stays the same, and the attribute must follow the new element.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (inert) el.setAttribute('inert', '');
    else el.removeAttribute('inert');
  });
  return ref;
}
