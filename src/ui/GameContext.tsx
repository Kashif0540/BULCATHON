import { createContext, useContext } from 'react';
import type { Sfx } from '../audio/engine';
import type { Puzzle } from '../game/puzzle';
import type { Action, GameState, RunState } from '../game/state';

export interface GameCtx {
  state: GameState;
  run: RunState;
  puzzle: Puzzle;
  /** True only while the clock is running and the player is in the game. */
  playable: boolean;
  dispatch: (a: Action) => void;
  reducedMotion: boolean;
  sfx: (s: Sfx) => void;
  /** Speak a short message in the shared feedback area. */
  say: (text: string) => void;
}

export const GameContext = createContext<GameCtx | null>(null);

export function useGame(): GameCtx {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame outside provider');
  return ctx;
}
