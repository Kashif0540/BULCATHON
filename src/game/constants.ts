/** One run lasts exactly five minutes. */
export const RUN_MS = 5 * 60 * 1000;

export type FlowerId = 'red' | 'blue' | 'yellow' | 'purple' | 'green' | 'orange';

export interface Flower {
  id: FlowerId;
  /** Colour name, always shown next to the symbol so colour is never the only cue. */
  name: string;
  shape: string;
  symbol: string;
  color: string;
  /** Text colour that stays readable on top of `color`. */
  ink: string;
}

export const FLOWERS: readonly Flower[] = [
  { id: 'red', name: 'Red', shape: 'triangle', symbol: '▲', color: '#d23f37', ink: '#ffffff' },
  { id: 'blue', name: 'Blue', shape: 'circle', symbol: '●', color: '#2563c9', ink: '#ffffff' },
  { id: 'yellow', name: 'Yellow', shape: 'square', symbol: '■', color: '#f2c230', ink: '#1d1a10' },
  { id: 'purple', name: 'Purple', shape: 'diamond', symbol: '◆', color: '#7d47c4', ink: '#ffffff' },
  { id: 'green', name: 'Green', shape: 'star', symbol: '★', color: '#23864a', ink: '#ffffff' },
  { id: 'orange', name: 'Orange', shape: 'cross', symbol: '✚', color: '#f08a2c', ink: '#1d1408' },
];

export const FLOWER_IDS: readonly FlowerId[] = FLOWERS.map((f) => f.id);

export const FLOWER_BY_ID: Record<FlowerId, Flower> = Object.fromEntries(
  FLOWERS.map((f) => [f.id, f]),
) as Record<FlowerId, Flower>;

export const flowerLabel = (id: FlowerId): string => {
  const f = FLOWER_BY_ID[id];
  return `${f.name} ${f.shape}`;
};

/** Clause topics the invisible ink can point at. Each matches a clause title in Level 2. */
export const INK_TOPICS = ['Cookies', 'Notifications', 'Data', 'Exits'] as const;
export type InkTopic = (typeof INK_TOPICS)[number];

/** Every phrase means the same rule: reverse the order. */
export const INK_PHRASES = ['BACKWARDS', 'REVERSE', 'LAST TO FIRST'] as const;
export type InkPhrase = (typeof INK_PHRASES)[number];

export const GARDEN_CELLS = 9;
export const PLAN_SIZE = 4;
export const JUNCTIONS = 4;

/** Thresholds (ms left) at which screen readers hear the remaining time. */
export const ANNOUNCE_AT_MS = [240_000, 180_000, 120_000, 60_000, 30_000];
export const WARN_MS = 60_000;
export const DANGER_MS = 30_000;
