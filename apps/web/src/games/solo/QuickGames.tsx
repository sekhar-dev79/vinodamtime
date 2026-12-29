import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { TICKET_THEMES } from '@vinodam/config';
import { generateNumberSequence } from '@vinodam/fairness';
import { COLOR_OPTIONS, createColorRushPrompt } from '@vinodam/game-color-rush';
import { connectFourModule, type ConnectFourState } from '@vinodam/game-connect-four';
import { createDefaultJaldiFiveConfig, evaluatePattern, generateTambolaTicket } from '@vinodam/game-jaldi-five';
import { createMemoryDeck, type MemoryCard, type MemoryTheme } from '@vinodam/game-memory-match';
import { createNumberRushBoard, getNextExpectedNumber } from '@vinodam/game-number-rush';
import { computeAverageReactionMs, sampleReactionDelayMs, type ReactionRoundResult } from '@vinodam/game-reaction-battle';
import { ticTacToeModule, type TicTacToeState } from '@vinodam/game-tic-tac-toe';
import type { JaldiTicketDto } from '@vinodam/shared-types';
import { Badge, Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../../components/BoardThemePills';
import { NumberBall } from '../../components/NumberBall';
import { TambolaBoard } from '../../components/TambolaBoard';
import { TambolaTicketView } from '../../components/TambolaTicketView';
import { GameScreen, type MatchResult } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageOption } from '../../stage/StageOption';
import { useAppStore } from '../../state/useAppStore';
import { ConnectFourBoard, TicTacToeBoard } from '../ClassicBoards';
import { MEM_THEME_IDS, MEM_THEME_OPTIONS, MEM_THEMES, NR_THEME_IDS, NR_THEME_OPTIONS, NR_THEMES, type MemThemeId, type NrThemeId } from '../classicBoardThemes';
import {
  BotLevelOption,
  botLevelLabel,
  browserRng,
  nowIso,
  versusResult,
  VsModeOption,
  type BotDifficulty,
  type VsMode,
} from './shared';

/* --- Jaldi Five practice --- */
export const SoloJaldiFive: React.FC = () => {
  const stage = useStage();
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const makeRound = () => {
    const ticket: JaldiTicketDto = {
      ticketId: `solo-${Date.now().toString(36)}`,
      gameId: 'solo-practice',
      playerId: 'solo',
      ticketIndex: 0,
      grid: generateTambolaTicket(browserRng),
      marks: [],
      issuedAt: nowIso(),
    };
    return { ticket, seq: generateNumberSequence(90, browserRng) };
  };

  const [round, setRound] = useState(makeRound);
  const [drawn, setDrawn] = useState<number[]>([]);
  const [auto, setAuto] = useState(false);
  const [showBoard, setShowBoard] = useState(false);
  const cfg = useMemo(() => createDefaultJaldiFiveConfig(), []);
  const calledSet = useMemo(() => new Set(drawn), [drawn]);
  const fullHouse = round.ticket.grid.flat().every((n) => n === null || calledSet.has(n));

  const drawNext = () => {
    const n = round.seq[drawn.length];
    if (n === undefined || fullHouse) return;
    audioManager.announceNumber(n, prefs.locale);
    setDrawn([...drawn, n]);
  };
  const drawNextRef = useRef(drawNext);
  drawNextRef.current = drawNext;

  useEffect(() => {
    if (!auto || !stage.active) return undefined;
    const t = setInterval(() => drawNextRef.current(), 3500);
    return () => clearInterval(t);
  }, [auto, stage.active]);

  const toggleMark = (_tid: string, num: number, marked: boolean) => {
    if (marked && !calledSet.has(num)) {
      audioManager.playSfx('error');
      return;
    }
    audioManager.playSfx('mark');
    setRound((r) => {
      const set = new Set(r.ticket.marks);
      if (marked) set.add(num);
      else set.delete(num);
      return { ...r, ticket: { ...r.ticket, marks: Array.from(set).sort((a, b) => a - b) } };
    });
  };

  const patterns = cfg.patterns
    .filter((p) => p.enabled)
    .map((p) => ({ ...p, ev: evaluatePattern(round.ticket.grid, p, calledSet) }));
  const doneCount = patterns.filter((p) => p.ev.satisfied).length;
  const prevDoneRef = useRef(0);
  useEffect(() => {
    if (doneCount > prevDoneRef.current) audioManager.playSfx('correct');
    prevDoneRef.current = doneCount;
  }, [doneCount]);

  return (
    <GameScreen
      variant="Practice"
      status={fullHouse ? 'Full House!' : `${drawn.length} of 90 called`}
      setup={
        <StageOption
          label="Ticket"
          options={TICKET_THEMES}
          value={prefs.ticketTheme}
          onChange={(ticketTheme) => setPreferences({ ticketTheme })}
        />
      }
      result={
        fullHouse
          ? {
              kind: 'done',
              headline: 'Full House!',
              subtitle: 'All 15 numbers on your ticket have been called.',
              score: { value: drawn.length, label: `${drawn.length} calls`, better: 'low' },
              stats: [
                { label: 'Numbers called', value: `${drawn.length} of 90` },
                { label: 'Patterns', value: `${doneCount} of ${patterns.length}` },
              ],
            }
          : null
      }
      onRestart={() => {
        setAuto(false);
        setDrawn([]);
        setRound(makeRound());
      }}
    >
      <div className="vt-split">
        <div className="vt-split-side space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <NumberBall value={drawn[drawn.length - 1] ?? null} size="lg" pulse />
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="lg" onClick={drawNext}><SkipForward className="h-5 w-5" /> Draw</Button>
            <Button size="lg" variant={auto ? 'danger' : 'secondary'} onClick={() => setAuto((v) => !v)}>
              {auto ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />} {auto ? 'Stop' : 'Auto'}
            </Button>
          </div>
        </div>
        {drawn.length > 1 && (
          <p className="text-center text-sm font-bold tabular-nums text-[var(--vt-fg-muted)]">
            Earlier: {drawn.slice(-6, -1).reverse().join(', ')}
          </p>
        )}
        <div className="flex justify-center">
          <Button size="sm" variant="outline" aria-expanded={showBoard} onClick={() => setShowBoard((v) => !v)}>
            {showBoard ? 'Hide' : 'Show'} all 90 numbers
          </Button>
        </div>
        </div>
        <div className="w-full max-w-2xl space-y-3">
        <TambolaTicketView
          ticket={round.ticket}
          theme={prefs.ticketTheme}
          calledNumbers={calledSet}
          largeText={prefs.largeText}
          onToggleMark={toggleMark}
        />
        <div className="flex flex-wrap justify-center gap-2">
          {patterns.map((p) => (
            <Badge key={p.id} tone={p.ev.satisfied ? 'success' : 'neutral'}>
              {p.label}: {p.ev.matchedCount}/{p.ev.targetCount} {p.ev.satisfied ? '✓' : ''}
            </Badge>
          ))}
        </div>
        {showBoard && <TambolaBoard drawnNumbers={drawn} currentNumber={drawn[drawn.length - 1] ?? null} compact />}
        </div>
      </div>
    </GameScreen>
  );
};

/* --- Tic-Tac-Toe --- */
type TttSize = 3 | 4 | 5;
const tttConfig = (size: TttSize) => ({ boardSize: size, winLength: size === 5 ? 4 : 3, rounds: 1, turnTimerSeconds: 0 });

export const SoloTicTacToe: React.FC = () => {
  const stage = useStage();
  const [mode, setMode] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [size, setSize] = useState<TttSize>(3);
  const makeState = (sz: TttSize, m: VsMode): TicTacToeState =>
    ticTacToeModule.createInitialState(tttConfig(sz), {
      playerIds: m === 'bot' ? ['You', 'Bot'] : ['Player 1', 'Player 2'],
      rng: browserRng,
      nowIso: nowIso(),
    }).state;
  const [state, setState] = useState(() => makeState(3, 'bot'));
  const over = Boolean(state.winnerPlayerId || state.isDraw);
  const isBotTurn = mode === 'bot' && !over && state.currentTurnPlayerId === 'Bot';

  const reset = (sz = size, m = mode) => {
    setSize(sz);
    setMode(m);
    setState(makeState(sz, m));
  };

  // The bot answers after a beat so your own move registers first
  useEffect(() => {
    if (!isBotTurn || !stage.active) return undefined;
    const t = setTimeout(() => {
      const cfg = tttConfig(size);
      const act = ticTacToeModule.getBotAction?.(state, 'Bot', difficulty, cfg, browserRng);
      if (!act) return;
      const next = ticTacToeModule.applyAction(state, 'Bot', act, cfg);
      audioManager.playSfx('mark');
      setState(next.state);
    }, 480);
    return () => clearTimeout(t);
  }, [isBotTurn, stage.active, state, size, difficulty]);

  const handleMove = (cellIndex: number) => {
    if (isBotTurn || !stage.active) return;
    const cfg = tttConfig(size);
    if (!ticTacToeModule.validateAction(state, state.currentTurnPlayerId, { cellIndex }, cfg).valid) return;
    const next = ticTacToeModule.applyAction(state, state.currentTurnPlayerId, { cellIndex }, cfg);
    audioManager.playSfx(next.completed && !next.isDraw ? 'correct' : 'mark');
    setState(next.state);
  };

  const mySymbol = state.symbols[state.currentTurnPlayerId];
  return (
    <GameScreen
      variant={`${size}×${size}, ${mode === 'bot' ? botLevelLabel(difficulty) : 'pass and play'}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn}
      status={over ? 'Game over' : isBotTurn ? 'Bot is thinking' : mode === 'bot' ? `Your turn (${mySymbol})` : `${state.currentTurnPlayerId} (${mySymbol})`}
      setup={
        <>
          <VsModeOption value={mode} onChange={(m) => reset(size, m)} />
          {mode === 'bot' && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          <StageOption
            label="Board"
            options={[
              { id: 3, label: '3×3' },
              { id: 4, label: '4×4, 3 in a row' },
              { id: 5, label: '5×5, 4 in a row' },
            ]}
            value={size}
            onChange={(sz) => reset(sz as TttSize)}
          />
        </>
      }
      result={
        over
          ? versusResult(state.winnerPlayerId, mode === 'bot', {
              subtitle: state.isDraw ? 'Neither side blinked.' : undefined,
              stats: [{ label: 'Moves', value: state.moves }],
            })
          : null
      }
      onRestart={() => reset()}
    >
      <TicTacToeBoard state={state} canAct={!over && !isBotTurn} onPlay={handleMove} />
    </GameScreen>
  );
};

/* --- Connect Four --- */
const C4_CONFIG = { rows: 6, cols: 7, connectLength: 4 };

export const SoloConnectFour: React.FC = () => {
  const stage = useStage();
  const [mode, setMode] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const makeState = (m: VsMode): ConnectFourState =>
    connectFourModule.createInitialState(C4_CONFIG, {
      playerIds: m === 'bot' ? ['You', 'Bot'] : ['Player 1', 'Player 2'],
      rng: browserRng,
      nowIso: nowIso(),
    }).state;
  const [state, setState] = useState(() => makeState('bot'));
  const over = Boolean(state.winnerPlayerId || state.isDraw);
  const isBotTurn = mode === 'bot' && !over && state.currentTurnPlayerId === 'Bot';
  const discs = state.grid.flat().filter((c) => c !== null).length;

  const reset = (m = mode) => {
    setMode(m);
    setState(makeState(m));
  };

  const applyDrop = (playerId: string, col: number) => {
    if (!connectFourModule.validateAction(state, playerId, { col }, C4_CONFIG).valid) return;
    const next = connectFourModule.applyAction(state, playerId, { col }, C4_CONFIG);
    audioManager.playSfx(next.completed && !next.isDraw && playerId !== 'Bot' ? 'correct' : 'hop');
    setState(next.state);
  };

  useEffect(() => {
    if (!isBotTurn || !stage.active) return undefined;
    const t = setTimeout(() => {
      const act = connectFourModule.getBotAction?.(state, 'Bot', difficulty, C4_CONFIG, browserRng);
      if (!act) return;
      const next = connectFourModule.applyAction(state, 'Bot', act, C4_CONFIG);
      audioManager.playSfx('hop');
      setState(next.state);
    }, 620);
    return () => clearTimeout(t);
  }, [isBotTurn, stage.active, state, difficulty]);

  return (
    <GameScreen
      variant={mode === 'bot' ? botLevelLabel(difficulty) : 'Pass and play'}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn}
      status={over ? 'Game over' : isBotTurn ? 'Bot is thinking' : mode === 'bot' ? 'Your turn' : `${state.currentTurnPlayerId}'s turn`}
      setup={
        <>
          <VsModeOption value={mode} onChange={reset} />
          {mode === 'bot' && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
        </>
      }
      result={
        over
          ? versusResult(state.winnerPlayerId, mode === 'bot', {
              subtitle: state.isDraw ? 'The board is full.' : 'Four in a row.',
              stats: [{ label: 'Discs played', value: discs }],
            })
          : null
      }
      onRestart={() => reset()}
    >
      <ConnectFourBoard
        state={state}
        canAct={stage.active && !over && !isBotTurn}
        onDrop={(col) => applyDrop(state.currentTurnPlayerId, col)}
      />
    </GameScreen>
  );
};

/* --- Memory Match --- */
const MEMORY_SETS: ReadonlyArray<{ id: MemoryTheme; label: string }> = [
  { id: 'festive', label: 'Festive' },
  { id: 'fruits', label: 'Fruits' },
  { id: 'animals', label: 'Animals' },
  { id: 'symbols', label: 'Symbols' },
];

export const SoloMemoryMatch: React.FC = () => {
  const [skinId, setSkinId] = useBoardTheme<MemThemeId>('vt_memory_theme_v1', MEM_THEME_IDS, 'classic');
  const [theme, setTheme] = useState<MemoryTheme>('festive');
  const [cards, setCards] = useState<MemoryCard[]>(() => createMemoryDeck(8, 'festive', browserRng));
  const [flipped, setFlipped] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pal = MEM_THEMES[skinId];
  const pairsFound = cards.filter((c) => c.matched).length / 2;
  const over = cards.every((c) => c.matched);

  useEffect(() => () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  }, []);

  const reset = (th = theme) => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = null;
    setTheme(th);
    setCards(createMemoryDeck(8, th, browserRng));
    setFlipped([]);
    setMoves(0);
    setCombo(0);
  };

  const handleFlip = (id: number) => {
    if (cards[id]?.matched) return;
    let open = flipped;
    if (open.length === 2) {
      // Fast players can flip on without waiting for the mismatch to turn back
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
      open = [];
    }
    if (open.includes(id)) return;
    const next = [...open, id];
    setFlipped(next);
    if (next.length < 2) {
      audioManager.playSfx('flip');
      return;
    }
    setMoves((m) => m + 1);
    const a = cards[next[0]!]!;
    const b = cards[next[1]!]!;
    if (a.pairId === b.pairId) {
      audioManager.playSfx('correct');
      setCombo((c) => c + 1);
      setCards((cs) => cs.map((c) => (c.pairId === a.pairId ? { ...c, matched: true } : c)));
      setFlipped([]);
    } else {
      audioManager.playSfx('flip');
      setCombo(0);
      hideTimerRef.current = setTimeout(() => setFlipped([]), 900);
    }
  };

  return (
    <GameScreen
      variant={MEMORY_SETS.find((s) => s.id === theme)!.label}
      status={over ? 'All matched!' : combo > 1 ? `${combo} in a row!` : `${pairsFound} of ${cards.length / 2} pairs`}
      setup={<StageOption label="Card set" options={MEMORY_SETS} value={theme} onChange={reset} />}
      result={
        over
          ? {
              kind: 'done',
              headline: 'All pairs found!',
              subtitle: moves <= 14 ? 'That is a very sharp memory.' : 'Can you do it in fewer moves?',
              score: { value: moves, label: `${moves} moves`, better: 'low' },
              stats: [
                { label: 'Moves', value: moves },
                { label: 'Pairs', value: cards.length / 2 },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <BoardThemePills options={MEM_THEME_OPTIONS} value={skinId} onChange={setSkinId} compact label="Memory Match card style" />
      <div className="mx-auto grid w-full grid-cols-4 gap-2.5 sm:gap-3.5" style={{ maxWidth: 'min(600px, var(--vt-board))' }}>
        {cards.map((c) => {
          const open = c.matched || flipped.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => handleFlip(c.id)}
              aria-label={open ? c.symbol : 'Hidden card'}
              className={cn(
                'vt-flip aspect-square rounded-2xl transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
                open && 'vt-flip-open',
              )}
            >
              <span className="vt-flip-inner vt-cq">
                <span
                  className="vt-flip-face border-2 shadow-lg"
                  style={{
                    backgroundColor: pal.backBg,
                    borderColor: pal.backFg,
                    color: pal.backFg,
                    backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.13) 0 6px, transparent 6px 14px)',
                  }}
                >
                  <span className="h-[38%] w-[38%] rotate-45 rounded-md border-[3px] border-current opacity-80" />
                </span>
                {/* Hidden symbols stay out of the DOM so assistive tech never reveals them early */}
                <span
                  className="vt-flip-face vt-flip-front border-2 text-[52cqw]"
                  style={{
                    backgroundColor: c.matched ? pal.matchBg : pal.openBg,
                    borderColor: c.matched ? pal.matchBorder : pal.openBorder,
                  }}
                >
                  {open ? c.symbol : ''}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </GameScreen>
  );
};

/* --- Number Rush --- */
type RushSize = 3 | 4 | 5;

export const SoloNumberRush: React.FC = () => {
  const stage = useStage();
  const [skinId, setSkinId] = useBoardTheme<NrThemeId>('vt_nr_theme_v1', NR_THEME_IDS, 'classic');
  const [size, setSize] = useState<RushSize>(4);
  const [board, setBoard] = useState(() => createNumberRushBoard(4, 'asc', browserRng));
  const [done, setDone] = useState(0);
  const [misses, setMisses] = useState(0);
  const [missed, setMissed] = useState<number | null>(null);
  const [finalMs, setFinalMs] = useState(0);
  const expected = getNextExpectedNumber(board, done);
  const pal = NR_THEMES[skinId];

  const reset = (sz = size) => {
    setSize(sz);
    setBoard(createNumberRushBoard(sz, 'asc', browserRng));
    setDone(0);
    setMisses(0);
    setMissed(null);
  };

  const tap = (n: number) => {
    if (expected === null) return;
    if (n !== expected) {
      audioManager.playSfx('error');
      setMisses((m) => m + 1);
      setMissed(n);
      return;
    }
    setMissed(null);
    if (done + 1 >= board.numbers.length) {
      setFinalMs(stage.clockMs());
      audioManager.playSfx('winner');
    } else {
      audioManager.playSfx('mark');
    }
    setDone(done + 1);
  };

  const seconds = (finalMs / 1000).toFixed(2);
  return (
    <GameScreen
      variant={`${size}×${size}`}
      status={expected === null ? 'Cleared!' : <>Find <span className="text-xl leading-none text-[var(--vt-primary)]">{expected}</span></>}
      setup={
        <StageOption
          label="Grid"
          options={[{ id: 3, label: '3×3' }, { id: 4, label: '4×4' }, { id: 5, label: '5×5' }]}
          value={size}
          onChange={(sz) => reset(sz as RushSize)}
        />
      }
      revealDelayMs={700}
      result={
        expected === null
          ? {
              kind: 'done',
              headline: `${seconds} seconds`,
              subtitle: misses === 0 ? 'Not a single miss.' : 'Fewer misses means a faster run.',
              score: { value: finalMs, label: `${seconds}s`, better: 'low' },
              stats: [
                { label: 'Grid', value: `${size}×${size}` },
                { label: 'Misses', value: misses },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <BoardThemePills options={NR_THEME_OPTIONS} value={skinId} onChange={setSkinId} compact label="Number Rush board style" />
      <div className="mx-auto w-full space-y-3" style={{ maxWidth: 'min(560px, var(--vt-board))' }}>
        <div className="h-2.5 overflow-hidden rounded-full bg-black/35" aria-hidden="true">
          <div
            className="h-full rounded-full bg-[var(--vt-primary)] transition-[width] duration-200"
            style={{ width: `${(done / board.numbers.length) * 100}%` }}
          />
        </div>
        <div className="grid gap-2 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${board.gridSize}, minmax(0, 1fr))` }}>
          {board.numbers.map((n) => {
            const isDone = expected === null || n < expected;
            return (
              <button
                key={n}
                type="button"
                disabled={isDone}
                // pointerdown, not click: in a speed game the finger landing is the answer
                onPointerDown={() => tap(n)}
                onClick={(e) => {
                  if (e.detail === 0) tap(n);
                }}
                style={{
                  backgroundColor: isDone ? pal.doneBg : pal.cellBg,
                  borderColor: missed === n ? '#EF4444' : isDone ? pal.doneBorder : pal.cellBorder,
                  color: isDone ? pal.doneFg : pal.cellFg,
                }}
                className={cn(
                  'vt-cq flex aspect-square touch-none items-center justify-center rounded-2xl border-[3px] transition-[transform,opacity] duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
                  isDone && 'scale-90 opacity-30',
                )}
              >
                <span className="font-display text-[44cqw] font-extrabold tabular-nums leading-none">{n}</span>
              </button>
            );
          })}
        </div>
      </div>
    </GameScreen>
  );
};

/* --- Color Rush --- */
const COLOR_ROUNDS = 10;

export const SoloColorRush: React.FC = () => {
  const [prompt, setPrompt] = useState(() => createColorRushPrompt('medium', browserRng));
  const [answers, setAnswers] = useState<boolean[]>([]);
  const score = answers.filter(Boolean).length;
  const over = answers.length >= COLOR_ROUNDS;

  const choose = (id: string) => {
    if (over) return;
    const right = id === prompt.correctOptionId;
    audioManager.playSfx(right ? 'correct' : 'wrong');
    setAnswers([...answers, right]);
    setPrompt(createColorRushPrompt('medium', browserRng));
  };

  return (
    <GameScreen
      variant="10 rounds"
      status={over ? 'Time!' : `Round ${answers.length + 1} of ${COLOR_ROUNDS}`}
      revealDelayMs={600}
      result={
        over
          ? {
              kind: 'done',
              headline: `${score} out of ${COLOR_ROUNDS}`,
              subtitle: score >= 8 ? 'The signs could not fool you.' : 'Look at the ink first, the word second.',
              score: { value: score, label: `${score}/${COLOR_ROUNDS}`, better: 'high' },
            }
          : null
      }
      onRestart={() => {
        setAnswers([]);
        setPrompt(createColorRushPrompt('medium', browserRng));
      }}
    >
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 text-center sm:gap-5">
        <div className="flex gap-1.5" role="img" aria-label={`${score} correct so far`}>
          {Array.from({ length: COLOR_ROUNDS }, (_, i) => (
            <span
              key={i}
              className={cn(
                'h-3 w-5 rounded-full',
                answers[i] === undefined ? 'bg-black/35' : answers[i] ? 'bg-emerald-400' : 'bg-red-500',
              )}
            />
          ))}
        </div>
        <div className="flex min-h-[min(170px,34dvh)] w-full items-center justify-center rounded-3xl bg-white px-6 shadow-2xl sm:min-h-[min(230px,30dvh)]">
          <p key={answers.length} className="vt-tile-pop font-display text-5xl font-extrabold sm:text-7xl" style={{ color: prompt.ink.hex }}>
            {prompt.ink.shape} {prompt.word.label}
          </p>
        </div>
        <p className="text-base font-bold text-[var(--vt-fg-muted)]">Which colour is the ink?</p>
        <div className="grid w-full grid-cols-2 gap-2.5 sm:grid-cols-5">
          {COLOR_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => choose(opt.id)}
              className="min-h-[60px] rounded-2xl border-2 border-white/40 text-lg font-extrabold text-white shadow-lg transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white last:col-span-2 sm:last:col-span-1"
              style={{ backgroundColor: opt.hex }}
            >
              {opt.shape} {opt.label}
            </button>
          ))}
        </div>
      </div>
    </GameScreen>
  );
};

/* --- Reaction Battle --- */
const REACTION_ROUNDS = 5;

export const SoloReactionBattle: React.FC = () => {
  const stage = useStage();
  const [light, setLight] = useState<'idle' | 'waiting' | 'go'>('idle');
  const [results, setResults] = useState<ReactionRoundResult[]>([]);
  const goAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const over = results.length >= REACTION_ROUNDS;
  const last = results[results.length - 1];

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };
  useEffect(() => clearTimer, []);

  // Pausing disarms the light, so nobody comes back to a round already lost
  useEffect(() => {
    if (stage.active) return;
    clearTimer();
    setLight('idle');
  }, [stage.active]);

  const tap = () => {
    if (over) return;
    if (light === 'idle') {
      setLight('waiting');
      audioManager.playSfx('tick');
      timerRef.current = setTimeout(() => {
        goAtRef.current = performance.now();
        audioManager.playSfx('go');
        setLight('go');
      }, sampleReactionDelayMs(browserRng, 1400, 3800));
      return;
    }
    const falseStart = light === 'waiting';
    const reactionMs = falseStart ? null : Math.round(performance.now() - goAtRef.current);
    clearTimer();
    audioManager.playSfx(falseStart ? 'wrong' : 'correct');
    setResults([...results, { round: results.length + 1, falseStart, reactionMs }]);
    setLight('idle');
  };

  const avg = computeAverageReactionMs(results);
  const hits = results.filter((r) => r.reactionMs !== null).map((r) => r.reactionMs!);
  const result: MatchResult | null = over
    ? {
        kind: 'done',
        headline: avg !== null ? `${avg} ms average` : 'All false starts',
        subtitle: hits.length === REACTION_ROUNDS ? 'Five clean starts.' : `${REACTION_ROUNDS - hits.length} false start${REACTION_ROUNDS - hits.length === 1 ? '' : 's'}.`,
        // Only a clean set can hold the record, otherwise one lucky tap would beat five honest ones
        score: avg !== null && hits.length === REACTION_ROUNDS ? { value: avg, label: `${avg} ms`, better: 'low' } : undefined,
        stats: [
          { label: 'Fastest', value: hits.length > 0 ? `${Math.min(...hits)} ms` : 'None' },
          { label: 'Clean hits', value: `${hits.length} of ${REACTION_ROUNDS}` },
        ],
      }
    : null;

  return (
    <GameScreen
      variant="5 rounds"
      showClock={false}
      status={over ? 'Finished' : `Round ${results.length + 1} of ${REACTION_ROUNDS}`}
      revealDelayMs={900}
      result={result}
      onRestart={() => {
        clearTimer();
        setResults([]);
        setLight('idle');
      }}
    >
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-5 text-center">
        <button
          type="button"
          onPointerDown={tap}
          onClick={(e) => {
            if (e.detail === 0) tap();
          }}
          className={cn(
            'flex min-h-[min(56dvh,460px)] w-full touch-none select-none flex-col items-center justify-center gap-3 rounded-[2.5rem] border-4 px-6 text-white shadow-2xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
            light === 'idle' && 'border-white/30 bg-black/35',
            light === 'waiting' && 'border-red-300 bg-[#A61B1B]',
            light === 'go' && 'border-white bg-[#12853F]',
          )}
        >
          <span className="vt-heading text-5xl font-extrabold leading-none sm:text-7xl">
            {light === 'waiting' ? 'Wait' : light === 'go' ? '★ Tap! ★' : last ? (last.falseStart ? 'Too early' : `${last.reactionMs} ms`) : 'Ready?'}
          </span>
          <span className="text-base font-bold opacity-90">
            {light === 'idle' ? (over ? 'All rounds done' : 'Tap to arm the light') : light === 'waiting' ? 'Hold until it turns green' : 'Now, now, now'}
          </span>
        </button>
        <ol className="grid w-full grid-cols-5 gap-2">
          {Array.from({ length: REACTION_ROUNDS }, (_, i) => {
            const r = results[i];
            return (
              <li
                key={i}
                className={cn(
                  'flex min-h-[52px] items-center justify-center rounded-2xl text-sm font-extrabold tabular-nums',
                  !r ? 'bg-black/25 text-[var(--vt-fg-muted)]' : r.falseStart ? 'bg-red-500/30 text-white' : 'bg-emerald-500/30 text-white',
                )}
              >
                {!r ? i + 1 : r.falseStart ? 'Early' : `${r.reactionMs}`}
              </li>
            );
          })}
        </ol>
      </div>
    </GameScreen>
  );
};
