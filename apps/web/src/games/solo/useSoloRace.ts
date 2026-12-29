import { useEffect, useRef, useState } from 'react';
import type { GameModule } from '@vinodam/game-engine';
import { useStage } from '../../stage/GameStage';
import { browserRng, type BotDifficulty } from './shared';

/** How long a rival takes over its next action */
type Pace<S, A> = (state: S, action: A, level: BotDifficulty) => number;

/** A game where everyone plays at once, on this device: you, any number of bots, and a clock that stops when you pause */
export function useSoloRace<C, S, A>(module: GameModule<C, S, A>, firstConfig: C, pace: Pace<S, A>) {
  const stage = useStage();
  const [cfg, setCfg] = useState(firstConfig);
  const [rivals, setRivals] = useState(0);
  const [level, setLevel] = useState<BotDifficulty>('medium');
  /** Changes with every new match, so a board can start over cleanly */
  const [match, setMatch] = useState(0);
  const make = (c: C, n: number): S =>
    module.createInitialState(c, {
      playerIds: ['You', ...Array.from({ length: n }, (_, i) => (n === 1 ? 'Bot' : `Bot ${i + 1}`))],
      rng: browserRng, nowIso: new Date(0).toISOString(), // the stage clock starts at zero
    }).state;
  const [state, setState] = useState(() => make(firstConfig, 0));
  const latest = useRef(state);
  const commit = (next: S) => {
    latest.current = next;
    setState(next);
  };
  const reset = ({ c = cfg, n = rivals, l = level }: { c?: C; n?: number; l?: BotDifficulty } = {}) => {
    setCfg(c);
    setRivals(n);
    setLevel(l);
    setMatch((m) => m + 1);
    commit(make(c, n));
  };

  const act = (id: string, action: A): boolean => {
    if (!module.validateAction(latest.current, id, action, cfg).valid) return false;
    commit(module.applyAction(latest.current, id, action, cfg, browserRng, stage.clockMs()).state);
    return true;
  };

  const { active, clockMs } = stage;
  const actRef = useRef(act);
  actRef.current = act;
  const paceRef = useRef(pace);
  paceRef.current = pace;
  useEffect(() => {
    if (!active || rivals === 0) return undefined;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, run: () => void) => {
      const t = setTimeout(() => {
        timers.delete(t);
        run();
      }, ms);
      timers.add(t);
    };
    const live = (id: string) => {
      const action = module.getBotAction!(latest.current, id, level, cfg, browserRng);
      if (!action) return later(200, () => live(id));
      return later(paceRef.current(latest.current, action, level), () => {
        actRef.current(id, action);
        live(id);
      });
    };
    for (let i = 0; i < rivals; i++) live(rivals === 1 ? 'Bot' : `Bot ${i + 1}`);
    return () => timers.forEach(clearTimeout);
  }, [active, rivals, level, cfg, match, module]);

  const ends = module.deadline?.(state) ?? null;
  useEffect(() => {
    if (!active || ends === null) return undefined;
    const t = setTimeout(() => commit(module.onDeadline!(latest.current, cfg, clockMs()).state), Math.max(0, ends - clockMs()));
    return () => clearTimeout(t);
  }, [active, ends, clockMs, cfg, module]);

  return { stage, cfg, rivals, level, match, state, reset, commit, play: (a: A) => stage.active && act('You', a) };
}

/** Somewhere between two thirds and four thirds of the usual time, so rivals never sound like a metronome */
export const around = (ms: number) => ms * (0.66 + Math.random() * 0.68);

export const RIVAL_OPTIONS = [{ id: 0, label: 'On your own' }, { id: 1, label: 'Against a bot' }] as const;
