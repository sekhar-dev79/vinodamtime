import React, { useEffect, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { computeAverageReactionMs, reactionWinner, sampleBotReaction, sampleDecoys, sampleReactionDelayMs } from '@vinodam/game-reaction-battle';
import { cn } from '@vinodam/ui';
import { GameScreen, type MatchResult } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageOption } from '../../stage/StageOption';
import { BotLevelOption, botLevelLabel, browserRng, versusResult, type BotDifficulty } from './shared';

const MODES = [{ id: 'bot', label: 'Against a bot' }, { id: 'duel', label: 'Two players' }, { id: 'solo', label: 'Time trial' }] as const;
type Mode = (typeof MODES)[number]['id'];
type Light = 'ready' | 'wait' | 'trick' | 'go' | 'shown';
/** One round: a time in ms, or null for jumping the light. `b` stays undefined on your own. */
interface Round {
  a: number | null | undefined;
  b: number | null | undefined;
}
const SOLO_ROUNDS = 5;
const TO_WIN = 3;
const SLOW_MS = 2000;
const NAMES: Record<Mode, [string, string]> = { bot: ['You', 'Bot'], duel: ['Player 1', 'Player 2'], solo: ['You', ''] };
const say = (ms: number | null | undefined) => (ms === undefined ? 'Too slow' : ms === null ? 'Too early' : `${ms} ms`);

export const SoloReactionBattle: React.FC = () => {
  const stage = useStage();
  const [mode, setMode] = useState<Mode>('bot');
  const [level, setLevel] = useState<BotDifficulty>('medium');
  const [tricks, setTricks] = useState<'off' | 'on'>('off');
  const [light, setLight] = useState<Light>('ready');
  const [rounds, setRounds] = useState<Round[]>([]);
  const goAt = useRef(0);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const frame = useRef(0);
  const botMs = useRef<number | null>(null);

  const winnerOf = (r: Round) => {
    const w = reactionWinner(r.a ?? (r.a === undefined ? SLOW_MS : null), r.b ?? (r.b === undefined ? SLOW_MS : null));
    return mode === 'solo' ? null : w;
  };
  const wins = { a: rounds.filter((r) => winnerOf(r) === 'a').length, b: rounds.filter((r) => winnerOf(r) === 'b').length };
  const over = mode === 'solo' ? rounds.length >= SOLO_ROUNDS : wins.a >= TO_WIN || wins.b >= TO_WIN;
  const last = rounds[rounds.length - 1];

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    cancelAnimationFrame(frame.current);
  };
  useEffect(() => stop, []);

  const finishRound = (r: Round) => {
    stop();
    const w = winnerOf(r);
    const good = mode === 'solo' ? r.a != null : mode === 'duel' ? w !== null : w === 'a';
    audioManager.playSfx(good ? 'stop-watch' : 'too-soon');
    setRounds((list) => [...list, r]);
    setLight('shown');
  };
  const finishRef = useRef(finishRound);
  finishRef.current = finishRound;

  const arm = () => {
    stop();
    const delay = sampleReactionDelayMs(browserRng, 1500, 4300);
    botMs.current = mode === 'bot' ? sampleBotReaction(level, browserRng) : null;
    const later = (ms: number, f: () => void) => timers.current.push(setTimeout(f, ms));
    setLight('wait');
    audioManager.playSfx('ready');
    if (mode === 'bot' && botMs.current === null) {
      // The bot jumps the light, and the round is yours
      later(delay * 0.7, () => finishRef.current({ a: undefined, b: null }));
      return;
    }
    if (tricks === 'on') for (const at of sampleDecoys(delay, browserRng)) {
      later(at, () => setLight('trick'));
      later(at + 320, () => setLight('wait'));
    }
    later(delay, () => {
      setLight('go');
      audioManager.playSfx('signal');
      // Start counting when the green is actually painted, not when it was asked for
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => {
          goAt.current = performance.now();
        });
      });
      goAt.current = performance.now() + 16;
      later(SLOW_MS, () => finishRef.current({ a: undefined, b: mode === 'bot' ? botMs.current : undefined }));
    });
  };
  const armRef = useRef(arm);
  armRef.current = arm;

  // Pausing calls the round off, so nobody comes back to one already lost
  useEffect(() => {
    if (stage.active) return;
    stop();
    setLight((l) => (l === 'shown' ? l : 'ready'));
  }, [stage.active]);

  // Matches run by themselves; on your own you set the pace
  useEffect(() => {
    if (!stage.active || over || mode === 'solo' || (light !== 'ready' && light !== 'shown')) return undefined;
    const t = setTimeout(() => armRef.current(), light === 'ready' ? 900 : 2100);
    return () => clearTimeout(t);
  }, [stage.active, over, mode, light, rounds.length]);

  const tap = (side: 'a' | 'b', at: number) => {
    if (!stage.active || over) return;
    if (light === 'ready' || light === 'shown') {
      if (mode === 'solo') arm();
      return;
    }
    const ms = light === 'go' ? Math.max(1, Math.round(at - goAt.current)) : null;
    if (mode === 'duel') {
      // First hand down decides it: the other time no longer matters
      finishRound(side === 'a' ? { a: ms, b: undefined } : { a: undefined, b: ms });
    } else finishRound({ a: ms, b: mode === 'bot' ? botMs.current : undefined });
  };

  const reset = (m = mode) => {
    stop();
    setMode(m);
    setRounds([]);
    setLight('ready');
  };

  const [nameA, nameB] = NAMES[mode];
  const clean = rounds.map((r) => r.a).filter((ms): ms is number => typeof ms === 'number');
  const fastest = clean.length ? `${Math.min(...clean)} ms` : 'None';
  let result: MatchResult | null = null;
  if (over && mode === 'solo') {
    const avg = computeAverageReactionMs(rounds.map((r, i) => ({ round: i + 1, falseStart: r.a === null, reactionMs: r.a ?? null })));
    const missed = SOLO_ROUNDS - clean.length;
    result = {
      kind: 'done',
      headline: clean.length ? `${avg} ms average` : 'No clean starts',
      subtitle: missed === 0 ? 'Five clean starts.' : `${missed} missed, at 1500 ms each.`,
      // Only a clean set can hold the record, otherwise one lucky tap would beat five honest ones
      score: missed === 0 ? { value: avg, label: `${avg} ms`, better: 'low' } : undefined,
      stats: [{ label: 'Fastest', value: fastest }, { label: 'Clean starts', value: `${clean.length} of ${SOLO_ROUNDS}` }],
    };
  } else if (over) {
    result = versusResult(wins.a > wins.b ? nameA : nameB, mode === 'bot', {
      subtitle: `${wins.a} to ${wins.b} in ${rounds.length} rounds.`,
      stats: mode === 'bot' ? [{ label: 'Your fastest', value: fastest }] : [],
    });
  }

  const zone = (side: 'a' | 'b') => {
    const mine = light === 'shown' && last ? last[side] : undefined;
    const won = light === 'shown' && last ? winnerOf(last) === side : false;
    const foe = side === 'a' ? last?.b : last?.a;
    const title =
      light === 'go' ? 'Tap!'
      : light === 'trick' ? 'Not yet'
      : light === 'wait' ? 'Wait'
      : light === 'ready' ? (mode === 'solo' ? 'Tap to start' : 'Get ready')
      : mode === 'solo' ? say(mine)
      : winnerOf(last!) === null ? 'Dead heat'
      : typeof mine === 'number' ? `${mine} ms` : mine === null ? 'Too early' : won ? 'Yours!' : 'Too slow';
    const sub =
      light === 'go' ? 'Now, now, now'
      : light === 'wait' || light === 'trick' ? 'Hands off until it turns green'
      : light === 'ready' ? (mode === 'solo' ? 'Then hit it the moment it turns green' : `First to ${TO_WIN}`)
      : over ? ''
      : mode === 'solo' ? 'Tap for the next one'
      : won && foe === null ? `${side === 'a' ? nameB : nameA} jumped the light`
      : won ? 'Round won' : winnerOf(last!) ? 'Round lost' : '';
    return (
      <button
        key={side}
        type="button"
        onPointerDown={(e) => tap(side, e.timeStamp)}
        onClick={(e) => e.detail === 0 && tap(side, e.timeStamp)}
        data-light={light === 'shown' ? (mode === 'solo' ? (typeof mine === 'number' ? 'won' : 'lost') : won ? 'won' : winnerOf(last!) ? 'lost' : 'ready') : light}
        aria-label={mode === 'duel' ? `${side === 'a' ? nameA : nameB}: ${title}` : undefined}
        className={cn('vt-react', side === 'b' && 'vt-react-far')}
      >
        {mode === 'duel' && <span className="text-lg font-extrabold">{side === 'a' ? nameA : nameB}, {wins[side]}</span>}
        <span className="vt-heading text-5xl font-extrabold leading-none sm:text-7xl" aria-live="assertive">{title}</span>
        <span className="min-h-[1.5rem] text-base font-bold">{sub}</span>
      </button>
    );
  };

  return (
    <GameScreen
      variant={`${mode === 'bot' ? botLevelLabel(level) : mode === 'duel' ? 'Two players' : 'Time trial'}${tricks === 'on' ? ', with tricks' : ''}`}
      showClock={false}
      sameDevice={mode === 'duel'}
      status={over ? 'Finished' : mode === 'solo' ? `Round ${Math.min(rounds.length + 1, SOLO_ROUNDS)} of ${SOLO_ROUNDS}` : `${wins.a} : ${wins.b}`}
      revealDelayMs={1500}
      setup={
        <>
          <StageOption label="Play" options={MODES} value={mode} onChange={reset} />
          {mode === 'bot' && <BotLevelOption value={level} onChange={setLevel} />}
          <StageOption label="False lights" options={[{ id: 'off', label: 'None' }, { id: 'on', label: 'Yellow flashes to fool you' }]} value={tricks} onChange={setTricks} />
        </>
      }
      result={result}
      onRestart={() => reset()}
    >
      <div className={cn('vt-react-table', mode === 'duel' && 'vt-react-duel')}>
        {mode === 'duel' ? <>{zone('b')}{zone('a')}</> : zone('a')}
        {mode === 'solo' && (
          <ol className="grid w-full grid-cols-5 gap-2" aria-label="Rounds">
            {Array.from({ length: SOLO_ROUNDS }, (_, i) => {
              const r = rounds[i];
              return (
                <li key={i} className={cn('flex min-h-[48px] items-center justify-center rounded-2xl text-center text-sm font-extrabold tabular-nums text-white', !r ? 'bg-black/25' : typeof r.a === 'number' ? 'bg-emerald-700' : 'bg-red-800')}>
                  {r ? (typeof r.a === 'number' ? r.a : r.a === null ? 'Early' : 'Slow') : i + 1}
                </li>
              );
            })}
          </ol>
        )}
        {mode === 'bot' && (
          <div className="w-full rounded-2xl bg-black/30 px-4 py-3 text-white">
            {([['a', 'You'], ['b', 'Bot']] as const).map(([side, name]) => {
              const ms = light === 'shown' && last ? last[side] : undefined;
              const other = light === 'shown' && last ? last[side === 'a' ? 'b' : 'a'] : undefined;
              return (
                <div key={side} className="flex items-center gap-3 py-1 text-base font-bold">
                  <span className="flex w-16 items-center gap-1.5">{name === 'Bot' && <Bot className="h-4 w-4" aria-hidden="true" />}{name}</span>
                  <span className="h-3 flex-1 overflow-hidden rounded-full bg-black/40">
                    <span className="block h-full origin-left rounded-full transition-transform duration-500" style={{ background: side === 'a' ? '#7CF0A5' : '#FFB4A8', transform: `scaleX(${typeof ms === 'number' ? Math.min(1, ms / 600) : 0})` }} />
                  </span>
                  <span className="w-20 text-right tabular-nums">{light === 'shown' && last ? (ms === undefined && other === null ? 'Safe' : say(ms)) : ''}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </GameScreen>
  );
};
