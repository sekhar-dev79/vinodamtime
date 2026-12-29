import { useEffect, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import type { GameModule, RoundMatch } from '@vinodam/game-engine';
import { useStage } from '../../stage/GameStage';
import { browserRng, nowIso, type BotDifficulty, type VsMode } from './shared';

type DuelState = RoundMatch & { currentTurnPlayerId: string; winnerPlayerId: string | null; isDraw: boolean; moves: number };

/** A two-player game of short rounds on this device: a bot or a friend, undo, hints and the round changes */
export function useSoloDuel<C, S extends DuelState, A extends object>(module: GameModule<C, S, A | { next: true }>, firstConfig: C) {
  const stage = useStage();
  const [mode, setMode] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [opener, setOpener] = useState<'you' | 'bot'>('you');
  const [cfg, setCfg] = useState<C>(firstConfig);
  const [past, setPast] = useState<S[]>([]);
  const [hint, setHint] = useState<A | null>(null);
  const make = (m: VsMode, c: C, o: 'you' | 'bot'): S =>
    module.createInitialState(c, {
      playerIds: m === 'local' ? ['Player 1', 'Player 2'] : o === 'you' ? ['You', 'Bot'] : ['Bot', 'You'],
      rng: browserRng, nowIso: nowIso(),
    }).state;
  const [state, setState] = useState(() => make('bot', firstConfig, 'you'));

  const reset = ({ m = mode, c = cfg, o = opener } = {}) => {
    setMode(m);
    setCfg(c);
    setOpener(o);
    setPast([]);
    setHint(null);
    setState(make(m, c, o));
  };
  const over = Boolean(state.winnerPlayerId) || state.isDraw;
  const isBotTurn = mode === 'bot' && !over && state.currentTurnPlayerId === 'Bot';

  const act = (action: A | { next: true }) => {
    const id = state.currentTurnPlayerId;
    if (!stage.active || !module.validateAction(state, id, action, cfg).valid) return;
    // Undo stays inside a round: what is won is won
    setPast('next' in action ? [] : [...past, state]);
    setHint(null);
    setState(module.applyAction(state, id, action, cfg, browserRng).state);
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    if (!isBotTurn || !stage.active) return undefined;
    const t = setTimeout(() => {
      const a = module.getBotAction!(state, 'Bot', difficulty, cfg, browserRng);
      if (a) actRef.current(a);
    }, state.roundResult ? 2200 : 650);
    return () => clearTimeout(t);
  }, [isBotTurn, stage.active, state, difficulty, cfg, module]);

  const canAct = stage.active && !over && !isBotTurn;
  const undoTo = state.roundResult ? -1 : mode === 'local' ? past.length - 1 : past.map((p) => p.currentTurnPlayerId).lastIndexOf('You');
  return {
    mode, difficulty, setDifficulty, opener, cfg, state, over, isBotTurn, canAct, hint, reset,
    play: (a: A | { next: true }) => {
      audioManager.unlock();
      act(a);
    },
    canUndo: undoTo >= 0 && !isBotTurn && stage.active,
    undo: () => {
      setState(past[undoTo]!);
      setPast(past.slice(0, undoTo));
      setHint(null);
    },
    canHint: canAct && !state.roundResult,
    showHint: () => setHint(module.getBotAction!(state, state.currentTurnPlayerId, 'hard', cfg, browserRng) as A | null),
    status: over ? 'Game over'
      : state.roundResult ? `Round ${state.round} done`
      : `${state.rounds > 1 ? `Round ${state.round}: ` : ''}${isBotTurn ? 'bot is thinking' : mode === 'bot' ? 'your turn' : state.currentTurnPlayerId}`.replace(/^./, (c) => c.toUpperCase()),
  };
}
