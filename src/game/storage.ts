/**
 * Safe persistence. Uses localStorage when it works and falls back to memory when
 * it is missing or throws (private mode, blocked site data, quota). Never crashes.
 */
import { EMPTY_STATS, isRunState, type RunState, type Stats } from './state';

export const KEY_PREFIX = 'lasttab.v1.';
export const KEYS = {
  run: `${KEY_PREFIX}run`,
  stats: `${KEY_PREFIX}stats`,
  settings: `${KEY_PREFIX}settings`,
} as const;

export interface Settings {
  muted: boolean;
  volume: number;
  /** null = follow the system setting; true/false = player override. */
  reducedMotion: boolean | null;
}

export const DEFAULT_SETTINGS: Settings = { muted: false, volume: 0.7, reducedMotion: null };

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStore implements KV {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

/** Wraps a possibly-broken store: any throw permanently switches to memory. */
export class SafeStore implements KV {
  private memory = new MemoryStore();
  private usingMemory: boolean;

  constructor(private backing: KV | null) {
    this.usingMemory = !backing || !SafeStore.works(backing);
  }

  static works(s: KV): boolean {
    try {
      const k = `${KEY_PREFIX}probe`;
      s.setItem(k, '1');
      const ok = s.getItem(k) === '1';
      s.removeItem(k);
      return ok;
    } catch {
      return false;
    }
  }

  get persistent() {
    return !this.usingMemory;
  }

  getItem(k: string): string | null {
    if (!this.usingMemory && this.backing) {
      try {
        return this.backing.getItem(k);
      } catch {
        this.usingMemory = true;
      }
    }
    return this.memory.getItem(k);
  }

  setItem(k: string, v: string): void {
    this.memory.setItem(k, v);
    if (!this.usingMemory && this.backing) {
      try {
        this.backing.setItem(k, v);
      } catch {
        this.usingMemory = true;
      }
    }
  }

  removeItem(k: string): void {
    this.memory.removeItem(k);
    if (!this.usingMemory && this.backing) {
      try {
        this.backing.removeItem(k);
      } catch {
        this.usingMemory = true;
      }
    }
  }
}

function browserStorage(): KV | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

let store: SafeStore | null = null;
export function getStore(): SafeStore {
  if (!store) store = new SafeStore(browserStorage());
  return store;
}
/** For tests. */
export function setStore(s: SafeStore) {
  store = s;
}

function readJson(key: string): unknown {
  const raw = getStore().getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function parseRun(raw: string | null): RunState | null {
  if (raw === null) return null;
  try {
    const x = JSON.parse(raw);
    return isRunState(x) ? x : null;
  } catch {
    return null;
  }
}

export function parseStats(raw: unknown): Stats {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_STATS };
  const s = raw as Partial<Stats>;
  return {
    plays: Number.isFinite(s.plays) ? Number(s.plays) : 0,
    escapes: Number.isFinite(s.escapes) ? Number(s.escapes) : 0,
    bestTimeMs: typeof s.bestTimeMs === 'number' && s.bestTimeMs > 0 ? s.bestTimeMs : null,
    lastEnding: typeof s.lastEnding === 'string' ? s.lastEnding : null,
  };
}

export const loadRun = (): RunState | null => parseRun(getStore().getItem(KEYS.run));
export const saveRun = (run: RunState) => getStore().setItem(KEYS.run, JSON.stringify(run));
export const loadStats = (): Stats => parseStats(readJson(KEYS.stats));
export const saveStats = (s: Stats) => getStore().setItem(KEYS.stats, JSON.stringify(s));

export function loadSettings(): Settings {
  const raw = readJson(KEYS.settings) as Partial<Settings> | null;
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    muted: typeof raw.muted === 'boolean' ? raw.muted : DEFAULT_SETTINGS.muted,
    volume: typeof raw.volume === 'number' && raw.volume >= 0 && raw.volume <= 1 ? raw.volume : DEFAULT_SETTINGS.volume,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : null,
  };
}
export const saveSettings = (s: Settings) => getStore().setItem(KEYS.settings, JSON.stringify(s));
