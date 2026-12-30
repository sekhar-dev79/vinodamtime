import { useEffect, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import type { GameModule } from '@vinodam/game-engine';
import { useStage } from '../../stage/GameStage';
import { browserRng, nowIso, type BotDifficulty, type VsMode } from './shared';

type TableState = { currentTurnPlayerId: string; winnerPlayerId: string | null; isDraw?: boolean; roundResult?: unknown };

/** One game on this device, against bots or passed from hand to hand, with undo and hints */
export function useTable<C, S extends TableState, A extends object>(module: GameModule<C, S, A>, firstConfig: C, opts: {
  /** Who sits down, in turn order */
  seats: (mode: VsMode, opener: 'you' | 'bot') => string[];
  /** How long the last move takes on screen, before a bot answers it */
  botPause: (state: S) => number;
}) {
  const stage = useStage();
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const [mode, setMode] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [opener, setOpener] = useState<'you' | 'bot'>('you');
  const [cfg, setCfg] = useState<C>(firstConfig);
  const [past, setPast] = useState<S[]>([]);
  const [hint, setHint] = useState<A | null>(null);
  const make = (m: VsMode, c: C, o: 'you' | 'bot'): S => module.createInitialState(c, { playerIds: opts.seats(m, o), rng: browserRng, nowIso: nowIso() }).state;
  const [state, setState] = useState(() => make('bot', firstConfig, 'you'));

  const reset = ({ m = mode, c = cfg, o = opener } = {}) => {
    setMode(m);
    setCfg(c);
    setOpener(o);
    setPast([]);
    setHint(null);
    setState(make(m, c, o));
  };
  const over = Boolean(state.winnerPlayerId) || Boolean(state.isDraw);
  const turn = state.currentTurnPlayerId;
  const isBotTurn = !over && turn.startsWith('Bot');

  const act = (action: A) => {
    if (!stage.active || !module.validateAction(state, turn, action, cfg).valid) return false;
    setPast((p) => [...p, state]);
    setHint(null);
    setState(module.applyAction(state, turn, action, cfg, browserRng).state);
    return true;
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    if (!isBotTurn || !stage.active) return undefined;
    const t = setTimeout(() => {
      const a = module.getBotAction!(state, state.currentTurnPlayerId, difficulty, cfg, browserRng);
      if (a) actRef.current(a);
    }, optsRef.current.botPause(state));
    return () => clearTimeout(t);
  }, [isBotTurn, stage.active, state, difficulty, cfg, module]);

  const canAct = stage.active && !over && !isBotTurn;
  const undoTo = mode === 'local' ? past.length - 1 : past.map((p) => p.currentTurnPlayerId).lastIndexOf('You');
  return {
    mode, difficulty, setDifficulty, opener, cfg, state, over, isBotTurn, canAct, hint, reset,
    play: (a: A) => {
      audioManager.unlock();
      return act(a);
    },
    canUndo: undoTo >= 0 && !isBotTurn && !over && stage.active,
    undo: () => {
      setState(past[undoTo]!);
      setPast(past.slice(0, undoTo));
      setHint(null);
    },
    showHint: () => setHint(module.getBotAction!(state, turn, 'hard', cfg, browserRng)),
    resign: (action: A) => {
      if (stage.active && !over) setState(module.applyAction(state, mode === 'bot' ? 'You' : turn, action, cfg, browserRng).state);
    },
  };
}
