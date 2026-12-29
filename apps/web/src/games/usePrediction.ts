import { useMemo, useState } from 'react';
import { battle2048Module, type Battle2048State } from '@vinodam/game-battle-2048';
import type { GameModule } from '@vinodam/game-engine';
import { mazeRaceModule, type MazeRaceState } from '@vinodam/game-maze-race';
import type { GenericGameStateDto } from '@vinodam/shared-types';

type Action = Record<string, unknown>;
interface Fast {
  module: GameModule<never, unknown, Action>;
  /** How many moves of this player the state already holds */
  count: (state: unknown, me: string) => number;
}
const FAST: Record<string, Fast> = {
  'maze-race': { module: mazeRaceModule as never, count: (s, me) => (s as MazeRaceState).moves[me] ?? 0 },
  'battle-2048': { module: battle2048Module as never, count: (s, me) => (s as Battle2048State).boards[me]?.moves ?? 0 },
};

/**
 * In the two fast games your own moves show at once instead of after the trip to the server. The server still
 * decides: its state is the base, and only the moves it has not seen yet are played on top.
 */
export function usePrediction(dto: GenericGameStateDto, me: string, send: (a: Action) => Promise<boolean>) {
  const fast = FAST[dto.gameType];
  const [sent, setSent] = useState<{ game: string; n: number; action: Action }[]>([]);
  const state = useMemo(() => {
    if (!fast || dto.status !== 'IN_PROGRESS') return dto.state;
    let s: unknown = dto.state;
    for (const { game, n, action } of sent) {
      if (game !== dto.gameId || n < fast.count(s, me)) continue;
      if (!fast.module.validateAction(s, me, action, {} as never).valid) break;
      s = fast.module.applyAction(s, me, action, {} as never).state;
    }
    return s as Record<string, unknown>;
  }, [dto, sent, fast, me]);

  const act = (action: Action) => {
    if (!fast) return void send(action);
    if (!fast.module.validateAction(state, me, action, {} as never).valid) return undefined;
    const known = fast.count(dto.state, me);
    setSent((q) => [...q.filter((x) => x.game === dto.gameId && x.n >= known), { game: dto.gameId, n: fast.count(state, me), action }]);
    return void send(action).then((ok) => ok || setSent([]));
  };
  return { state, act };
}
