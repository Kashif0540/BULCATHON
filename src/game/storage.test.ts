import { describe, expect, it } from 'vitest';
import { initialState } from './state';
import { KEYS, MemoryStore, SafeStore, loadRun, loadSettings, loadStats, parseRun, saveRun, setStore, type KV } from './storage';

class ThrowingStore implements KV {
  getItem(): string | null {
    throw new Error('SecurityError');
  }
  setItem(): void {
    throw new Error('QuotaExceededError');
  }
  removeItem(): void {
    throw new Error('SecurityError');
  }
}

describe('storage fallback', () => {
  it('works with no localStorage at all', () => {
    const s = new SafeStore(null);
    setStore(s);
    expect(s.persistent).toBe(false);
    const run = initialState('demo', 'r').run;
    saveRun(run);
    expect(loadRun()?.id).toBe('r');
  });

  it('falls back to memory when localStorage throws', () => {
    const s = new SafeStore(new ThrowingStore());
    setStore(s);
    expect(s.persistent).toBe(false);
    expect(() => saveRun(initialState('demo', 'r').run)).not.toThrow();
    expect(loadRun()?.seed).toBe('demo');
    expect(loadStats().plays).toBe(0);
    expect(loadSettings().muted).toBe(false);
  });

  it('switches to memory if storage starts failing mid-game', () => {
    let broken = false;
    const backing = new MemoryStore();
    const flaky: KV = {
      getItem: (k) => {
        if (broken) throw new Error('x');
        return backing.getItem(k);
      },
      setItem: (k, v) => {
        if (broken) throw new Error('x');
        backing.setItem(k, v);
      },
      removeItem: (k) => backing.removeItem(k),
    };
    const s = new SafeStore(flaky);
    setStore(s);
    expect(s.persistent).toBe(true);
    broken = true;
    saveRun(initialState('seed-x', 'r9').run);
    expect(loadRun()?.id).toBe('r9');
  });

  it('ignores corrupted or foreign data', () => {
    expect(parseRun('not json')).toBeNull();
    expect(parseRun(JSON.stringify({ v: 2 }))).toBeNull();
    const s = new SafeStore(new MemoryStore());
    setStore(s);
    s.setItem(KEYS.stats, '{"plays":"lots"}');
    expect(loadStats().plays).toBe(0);
  });
});
