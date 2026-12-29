import React from 'react';
import type { RandomSource } from '@vinodam/fairness';
import { StageOption } from '../../stage/StageOption';
import type { MatchResult } from '../../stage/GameScreen';

/** Local browser CSPRNG implementing RandomSource via crypto.getRandomValues (rejection-sampled, unbiased) */
export const browserRng: RandomSource = {
  int(min: number, maxExclusive: number): number {
    const span = maxExclusive - min;
    const limit = Math.floor(0x100000000 / span) * span;
    const buf = new Uint32Array(1);
    while (true) {
      globalThis.crypto.getRandomValues(buf);
      const val = buf[0]!;
      if (val < limit) return min + (val % span);
    }
  },
};

export const nowIso = () => new Date().toISOString();

export type BotDifficulty = 'easy' | 'medium' | 'hard' | 'difficult';
export type VsMode = 'bot' | 'local';

const BOT_LEVELS = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'difficult', label: 'Master' },
] as const satisfies ReadonlyArray<{ id: BotDifficulty; label: string }>;

export const botLevelLabel = (id: BotDifficulty) => BOT_LEVELS.find((l) => l.id === id)!.label;

export const BotLevelOption: React.FC<{ value: BotDifficulty; onChange: (v: BotDifficulty) => void }> = (props) => (
  <StageOption label="Bot level" options={BOT_LEVELS} {...props} />
);

const VS_MODES = [
  { id: 'bot', label: 'Play the bot' },
  { id: 'local', label: 'Pass and play' },
] as const satisfies ReadonlyArray<{ id: VsMode; label: string }>;

export const VsModeOption: React.FC<{ value: VsMode; onChange: (v: VsMode) => void }> = (props) => (
  <StageOption label="Opponent" options={VS_MODES} {...props} />
);

/** Win / loss / draw from the local player's point of view. In pass-and-play somebody at the table always wins. */
export function versusResult(
  winnerId: string | null,
  vsBots: boolean,
  details: Omit<MatchResult, 'kind' | 'headline'>,
): MatchResult {
  if (winnerId === null) return { ...details, kind: 'draw', headline: "It's a draw" };
  const name = winnerId.replace('-', ' ');
  if (!vsBots) return { ...details, kind: 'done', headline: `${name} wins!` };
  return winnerId === 'You'
    ? { ...details, kind: 'win', headline: 'You win!' }
    : { ...details, kind: 'loss', headline: `${name} wins this one` };
}
