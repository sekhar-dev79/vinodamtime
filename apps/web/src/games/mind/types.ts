import type React from 'react';
import type { RandomSource } from '@vinodam/fairness';
import type { MindHint, MindLevel } from '@vinodam/game-mind';
import type { GameId } from '@vinodam/shared-types';

export interface MindBoardProps<P, S> {
  p: P;
  s: S;
  /** What the hint is talking about */
  look: ReadonlySet<number>;
  active: boolean;
  /** `same` carries on the last change, so one long drag is one undo */
  onChange: (next: S, same?: boolean) => void;
  /** A short word to the player, such as why a move did not count */
  say: (text: string) => void;
  /** The picture may show its colours */
  done: boolean;
}

export interface MindDef<P, S> {
  id: GameId;
  /** What each level means here, shown on the title screen */
  levels: Record<MindLevel, string>;
  make: (level: MindLevel, rng: RandomSource) => P;
  /** Pictures the player has had already, so a new one is new. The puzzle of the day does not look at them. */
  seen?: () => string[];
  start: (p: P) => S;
  done: (p: P, s: S) => boolean;
  hint: (p: P, s: S, past: readonly S[]) => MindHint<S> | null;
  Board: React.FC<MindBoardProps<P, S>>;
  /** Live status, e.g. "12 of 36 squares" */
  status: (p: P, s: S) => string;
  /** One line under the board until the first move */
  tip: string;
  /** The first page of the lesson */
  rules: string;
  lesson: { level: MindLevel; seed: number };
  headline?: (p: P) => string;
  onSolved?: (p: P) => void;
  /** How long the last move takes to be seen, when that is longer than usual */
  lastMoveMs?: number;
}
